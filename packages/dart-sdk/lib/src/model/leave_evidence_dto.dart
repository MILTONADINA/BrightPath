//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'leave_evidence_dto.g.dart';

/// LeaveEvidenceDto
///
/// Properties:
/// * [category]
/// * [reference] - Typed reference such as a paper form number (never a URL)
@BuiltValue()
abstract class LeaveEvidenceDto
    implements Built<LeaveEvidenceDto, LeaveEvidenceDtoBuilder> {
  @BuiltValueField(wireName: r'category')
  LeaveEvidenceDtoCategoryEnum get category;
  // enum categoryEnum {  HEALTH,  PREGNANCY,  DISABILITY,  FAMILY,  BEREAVEMENT,  OTHER,  };

  /// Typed reference such as a paper form number (never a URL)
  @BuiltValueField(wireName: r'reference')
  String get reference;

  LeaveEvidenceDto._();

  factory LeaveEvidenceDto([void updates(LeaveEvidenceDtoBuilder b)]) =
      _$LeaveEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LeaveEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LeaveEvidenceDto> get serializer =>
      _$LeaveEvidenceDtoSerializer();
}

class _$LeaveEvidenceDtoSerializer
    implements PrimitiveSerializer<LeaveEvidenceDto> {
  @override
  final Iterable<Type> types = const [LeaveEvidenceDto, _$LeaveEvidenceDto];

  @override
  final String wireName = r'LeaveEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LeaveEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(LeaveEvidenceDtoCategoryEnum),
    );
    yield r'reference';
    yield serializers.serialize(
      object.reference,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LeaveEvidenceDto object, {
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
    required LeaveEvidenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'category':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LeaveEvidenceDtoCategoryEnum),
          ) as LeaveEvidenceDtoCategoryEnum;
          result.category = valueDes;
          break;
        case r'reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reference = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LeaveEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LeaveEvidenceDtoBuilder();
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

class LeaveEvidenceDtoCategoryEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'HEALTH')
  static const LeaveEvidenceDtoCategoryEnum HEALTH =
      _$leaveEvidenceDtoCategoryEnum_HEALTH;
  @BuiltValueEnumConst(wireName: r'PREGNANCY')
  static const LeaveEvidenceDtoCategoryEnum PREGNANCY =
      _$leaveEvidenceDtoCategoryEnum_PREGNANCY;
  @BuiltValueEnumConst(wireName: r'DISABILITY')
  static const LeaveEvidenceDtoCategoryEnum DISABILITY =
      _$leaveEvidenceDtoCategoryEnum_DISABILITY;
  @BuiltValueEnumConst(wireName: r'FAMILY')
  static const LeaveEvidenceDtoCategoryEnum FAMILY =
      _$leaveEvidenceDtoCategoryEnum_FAMILY;
  @BuiltValueEnumConst(wireName: r'BEREAVEMENT')
  static const LeaveEvidenceDtoCategoryEnum BEREAVEMENT =
      _$leaveEvidenceDtoCategoryEnum_BEREAVEMENT;
  @BuiltValueEnumConst(wireName: r'OTHER')
  static const LeaveEvidenceDtoCategoryEnum OTHER =
      _$leaveEvidenceDtoCategoryEnum_OTHER;

  static Serializer<LeaveEvidenceDtoCategoryEnum> get serializer =>
      _$leaveEvidenceDtoCategoryEnumSerializer;

  const LeaveEvidenceDtoCategoryEnum._(String name) : super(name);

  static BuiltSet<LeaveEvidenceDtoCategoryEnum> get values =>
      _$leaveEvidenceDtoCategoryEnumValues;
  static LeaveEvidenceDtoCategoryEnum valueOf(String name) =>
      _$leaveEvidenceDtoCategoryEnumValueOf(name);
}
