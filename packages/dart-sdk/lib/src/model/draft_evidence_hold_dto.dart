//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'draft_evidence_hold_dto.g.dart';

/// DraftEvidenceHoldDto
///
/// Properties:
/// * [action]
/// * [targetType]
/// * [targetId]
/// * [holdRef] - Name of this hold on the target
/// * [purpose]
/// * [legalHold]
/// * [expiresAt]
@BuiltValue()
abstract class DraftEvidenceHoldDto
    implements Built<DraftEvidenceHoldDto, DraftEvidenceHoldDtoBuilder> {
  @BuiltValueField(wireName: r'action')
  DraftEvidenceHoldDtoActionEnum get action;
  // enum actionEnum {  PLACE,  RELEASE,  };

  @BuiltValueField(wireName: r'targetType')
  DraftEvidenceHoldDtoTargetTypeEnum get targetType;
  // enum targetTypeEnum {  file_object,  file_record,  conversation_message,  };

  @BuiltValueField(wireName: r'targetId')
  String get targetId;

  /// Name of this hold on the target
  @BuiltValueField(wireName: r'holdRef')
  String get holdRef;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'legalHold')
  bool get legalHold;

  @BuiltValueField(wireName: r'expiresAt')
  DateTime? get expiresAt;

  DraftEvidenceHoldDto._();

  factory DraftEvidenceHoldDto([void updates(DraftEvidenceHoldDtoBuilder b)]) =
      _$DraftEvidenceHoldDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DraftEvidenceHoldDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DraftEvidenceHoldDto> get serializer =>
      _$DraftEvidenceHoldDtoSerializer();
}

class _$DraftEvidenceHoldDtoSerializer
    implements PrimitiveSerializer<DraftEvidenceHoldDto> {
  @override
  final Iterable<Type> types = const [
    DraftEvidenceHoldDto,
    _$DraftEvidenceHoldDto
  ];

  @override
  final String wireName = r'DraftEvidenceHoldDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DraftEvidenceHoldDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(DraftEvidenceHoldDtoActionEnum),
    );
    yield r'targetType';
    yield serializers.serialize(
      object.targetType,
      specifiedType: const FullType(DraftEvidenceHoldDtoTargetTypeEnum),
    );
    yield r'targetId';
    yield serializers.serialize(
      object.targetId,
      specifiedType: const FullType(String),
    );
    yield r'holdRef';
    yield serializers.serialize(
      object.holdRef,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'legalHold';
    yield serializers.serialize(
      object.legalHold,
      specifiedType: const FullType(bool),
    );
    if (object.expiresAt != null) {
      yield r'expiresAt';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DraftEvidenceHoldDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required DraftEvidenceHoldDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DraftEvidenceHoldDtoActionEnum),
          ) as DraftEvidenceHoldDtoActionEnum;
          result.action = valueDes;
          break;
        case r'targetType':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DraftEvidenceHoldDtoTargetTypeEnum),
          ) as DraftEvidenceHoldDtoTargetTypeEnum;
          result.targetType = valueDes;
          break;
        case r'targetId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.targetId = valueDes;
          break;
        case r'holdRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.holdRef = valueDes;
          break;
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.purpose = valueDes;
          break;
        case r'legalHold':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.legalHold = valueDes;
          break;
        case r'expiresAt':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DraftEvidenceHoldDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DraftEvidenceHoldDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class DraftEvidenceHoldDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PLACE')
  static const DraftEvidenceHoldDtoActionEnum PLACE =
      _$draftEvidenceHoldDtoActionEnum_PLACE;
  @BuiltValueEnumConst(wireName: r'RELEASE')
  static const DraftEvidenceHoldDtoActionEnum RELEASE =
      _$draftEvidenceHoldDtoActionEnum_RELEASE;

  static Serializer<DraftEvidenceHoldDtoActionEnum> get serializer =>
      _$draftEvidenceHoldDtoActionEnumSerializer;

  const DraftEvidenceHoldDtoActionEnum._(String name) : super(name);

  static BuiltSet<DraftEvidenceHoldDtoActionEnum> get values =>
      _$draftEvidenceHoldDtoActionEnumValues;
  static DraftEvidenceHoldDtoActionEnum valueOf(String name) =>
      _$draftEvidenceHoldDtoActionEnumValueOf(name);
}

class DraftEvidenceHoldDtoTargetTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'file_object')
  static const DraftEvidenceHoldDtoTargetTypeEnum fileObject =
      _$draftEvidenceHoldDtoTargetTypeEnum_fileObject;
  @BuiltValueEnumConst(wireName: r'file_record')
  static const DraftEvidenceHoldDtoTargetTypeEnum fileRecord =
      _$draftEvidenceHoldDtoTargetTypeEnum_fileRecord;
  @BuiltValueEnumConst(wireName: r'conversation_message')
  static const DraftEvidenceHoldDtoTargetTypeEnum conversationMessage =
      _$draftEvidenceHoldDtoTargetTypeEnum_conversationMessage;

  static Serializer<DraftEvidenceHoldDtoTargetTypeEnum> get serializer =>
      _$draftEvidenceHoldDtoTargetTypeEnumSerializer;

  const DraftEvidenceHoldDtoTargetTypeEnum._(String name) : super(name);

  static BuiltSet<DraftEvidenceHoldDtoTargetTypeEnum> get values =>
      _$draftEvidenceHoldDtoTargetTypeEnumValues;
  static DraftEvidenceHoldDtoTargetTypeEnum valueOf(String name) =>
      _$draftEvidenceHoldDtoTargetTypeEnumValueOf(name);
}
