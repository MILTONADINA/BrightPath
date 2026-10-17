//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'leave_evidence_item_dto.g.dart';

/// LeaveEvidenceItemDto
///
/// Properties:
/// * [category]
/// * [evidenceRef] - A typed reference, never a URL
/// * [createdAt]
@BuiltValue()
abstract class LeaveEvidenceItemDto
    implements Built<LeaveEvidenceItemDto, LeaveEvidenceItemDtoBuilder> {
  @BuiltValueField(wireName: r'category')
  LeaveEvidenceItemDtoCategoryEnum get category;
  // enum categoryEnum {  HEALTH,  PREGNANCY,  DISABILITY,  FAMILY,  BEREAVEMENT,  OTHER,  };

  /// A typed reference, never a URL
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LeaveEvidenceItemDto._();

  factory LeaveEvidenceItemDto([void updates(LeaveEvidenceItemDtoBuilder b)]) =
      _$LeaveEvidenceItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LeaveEvidenceItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LeaveEvidenceItemDto> get serializer =>
      _$LeaveEvidenceItemDtoSerializer();
}

class _$LeaveEvidenceItemDtoSerializer
    implements PrimitiveSerializer<LeaveEvidenceItemDto> {
  @override
  final Iterable<Type> types = const [
    LeaveEvidenceItemDto,
    _$LeaveEvidenceItemDto,
  ];

  @override
  final String wireName = r'LeaveEvidenceItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LeaveEvidenceItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(LeaveEvidenceItemDtoCategoryEnum),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LeaveEvidenceItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required LeaveEvidenceItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'category':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LeaveEvidenceItemDtoCategoryEnum),
          ) as LeaveEvidenceItemDtoCategoryEnum;
          result.category = valueDes;
          break;
        case r'evidence_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LeaveEvidenceItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LeaveEvidenceItemDtoBuilder();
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

class LeaveEvidenceItemDtoCategoryEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'HEALTH')
  static const LeaveEvidenceItemDtoCategoryEnum HEALTH =
      _$leaveEvidenceItemDtoCategoryEnum_HEALTH;
  @BuiltValueEnumConst(wireName: r'PREGNANCY')
  static const LeaveEvidenceItemDtoCategoryEnum PREGNANCY =
      _$leaveEvidenceItemDtoCategoryEnum_PREGNANCY;
  @BuiltValueEnumConst(wireName: r'DISABILITY')
  static const LeaveEvidenceItemDtoCategoryEnum DISABILITY =
      _$leaveEvidenceItemDtoCategoryEnum_DISABILITY;
  @BuiltValueEnumConst(wireName: r'FAMILY')
  static const LeaveEvidenceItemDtoCategoryEnum FAMILY =
      _$leaveEvidenceItemDtoCategoryEnum_FAMILY;
  @BuiltValueEnumConst(wireName: r'BEREAVEMENT')
  static const LeaveEvidenceItemDtoCategoryEnum BEREAVEMENT =
      _$leaveEvidenceItemDtoCategoryEnum_BEREAVEMENT;
  @BuiltValueEnumConst(wireName: r'OTHER')
  static const LeaveEvidenceItemDtoCategoryEnum OTHER =
      _$leaveEvidenceItemDtoCategoryEnum_OTHER;

  static Serializer<LeaveEvidenceItemDtoCategoryEnum> get serializer =>
      _$leaveEvidenceItemDtoCategoryEnumSerializer;

  const LeaveEvidenceItemDtoCategoryEnum._(String name) : super(name);

  static BuiltSet<LeaveEvidenceItemDtoCategoryEnum> get values =>
      _$leaveEvidenceItemDtoCategoryEnumValues;
  static LeaveEvidenceItemDtoCategoryEnum valueOf(String name) =>
      _$leaveEvidenceItemDtoCategoryEnumValueOf(name);
}
