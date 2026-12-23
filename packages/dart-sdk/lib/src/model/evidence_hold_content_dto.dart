//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'evidence_hold_content_dto.g.dart';

/// EvidenceHoldContentDto
///
/// Properties:
/// * [action]
/// * [targetType]
/// * [targetId]
/// * [holdRef]
/// * [purpose]
/// * [legalHold]
/// * [expiresAt]
@BuiltValue()
abstract class EvidenceHoldContentDto
    implements Built<EvidenceHoldContentDto, EvidenceHoldContentDtoBuilder> {
  @BuiltValueField(wireName: r'action')
  EvidenceHoldContentDtoActionEnum get action;
  // enum actionEnum {  PLACE,  RELEASE,  };

  @BuiltValueField(wireName: r'targetType')
  EvidenceHoldContentDtoTargetTypeEnum get targetType;
  // enum targetTypeEnum {  file_object,  file_record,  conversation_message,  };

  @BuiltValueField(wireName: r'targetId')
  String get targetId;

  @BuiltValueField(wireName: r'holdRef')
  String get holdRef;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'legalHold')
  bool get legalHold;

  @BuiltValueField(wireName: r'expiresAt')
  DateTime? get expiresAt;

  EvidenceHoldContentDto._();

  factory EvidenceHoldContentDto(
          [void updates(EvidenceHoldContentDtoBuilder b)]) =
      _$EvidenceHoldContentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EvidenceHoldContentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EvidenceHoldContentDto> get serializer =>
      _$EvidenceHoldContentDtoSerializer();
}

class _$EvidenceHoldContentDtoSerializer
    implements PrimitiveSerializer<EvidenceHoldContentDto> {
  @override
  final Iterable<Type> types = const [
    EvidenceHoldContentDto,
    _$EvidenceHoldContentDto
  ];

  @override
  final String wireName = r'EvidenceHoldContentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EvidenceHoldContentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(EvidenceHoldContentDtoActionEnum),
    );
    yield r'targetType';
    yield serializers.serialize(
      object.targetType,
      specifiedType: const FullType(EvidenceHoldContentDtoTargetTypeEnum),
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
    yield r'expiresAt';
    yield object.expiresAt == null
        ? null
        : serializers.serialize(
            object.expiresAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    EvidenceHoldContentDto object, {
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
    required EvidenceHoldContentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(EvidenceHoldContentDtoActionEnum),
          ) as EvidenceHoldContentDtoActionEnum;
          result.action = valueDes;
          break;
        case r'targetType':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(EvidenceHoldContentDtoTargetTypeEnum),
          ) as EvidenceHoldContentDtoTargetTypeEnum;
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
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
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
  EvidenceHoldContentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EvidenceHoldContentDtoBuilder();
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

class EvidenceHoldContentDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PLACE')
  static const EvidenceHoldContentDtoActionEnum PLACE =
      _$evidenceHoldContentDtoActionEnum_PLACE;
  @BuiltValueEnumConst(wireName: r'RELEASE')
  static const EvidenceHoldContentDtoActionEnum RELEASE =
      _$evidenceHoldContentDtoActionEnum_RELEASE;

  static Serializer<EvidenceHoldContentDtoActionEnum> get serializer =>
      _$evidenceHoldContentDtoActionEnumSerializer;

  const EvidenceHoldContentDtoActionEnum._(String name) : super(name);

  static BuiltSet<EvidenceHoldContentDtoActionEnum> get values =>
      _$evidenceHoldContentDtoActionEnumValues;
  static EvidenceHoldContentDtoActionEnum valueOf(String name) =>
      _$evidenceHoldContentDtoActionEnumValueOf(name);
}

class EvidenceHoldContentDtoTargetTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'file_object')
  static const EvidenceHoldContentDtoTargetTypeEnum fileObject =
      _$evidenceHoldContentDtoTargetTypeEnum_fileObject;
  @BuiltValueEnumConst(wireName: r'file_record')
  static const EvidenceHoldContentDtoTargetTypeEnum fileRecord =
      _$evidenceHoldContentDtoTargetTypeEnum_fileRecord;
  @BuiltValueEnumConst(wireName: r'conversation_message')
  static const EvidenceHoldContentDtoTargetTypeEnum conversationMessage =
      _$evidenceHoldContentDtoTargetTypeEnum_conversationMessage;

  static Serializer<EvidenceHoldContentDtoTargetTypeEnum> get serializer =>
      _$evidenceHoldContentDtoTargetTypeEnumSerializer;

  const EvidenceHoldContentDtoTargetTypeEnum._(String name) : super(name);

  static BuiltSet<EvidenceHoldContentDtoTargetTypeEnum> get values =>
      _$evidenceHoldContentDtoTargetTypeEnumValues;
  static EvidenceHoldContentDtoTargetTypeEnum valueOf(String name) =>
      _$evidenceHoldContentDtoTargetTypeEnumValueOf(name);
}
