//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_guardian_target_dto.g.dart';

/// LmsGuardianTargetDto
///
/// Properties:
/// * [materialId]
/// * [studentId]
/// * [guardianUserId]
/// * [purpose]
/// * [projection]
/// * [publicationVersion]
/// * [releaseProfileVersion]
@BuiltValue()
abstract class LmsGuardianTargetDto
    implements Built<LmsGuardianTargetDto, LmsGuardianTargetDtoBuilder> {
  @BuiltValueField(wireName: r'materialId')
  String get materialId;

  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  @BuiltValueField(wireName: r'guardianUserId')
  String get guardianUserId;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'projection')
  LmsGuardianTargetDtoProjectionEnum get projection;
  // enum projectionEnum {  summary,  content,  };

  @BuiltValueField(wireName: r'publicationVersion')
  num get publicationVersion;

  @BuiltValueField(wireName: r'releaseProfileVersion')
  String get releaseProfileVersion;

  LmsGuardianTargetDto._();

  factory LmsGuardianTargetDto([void updates(LmsGuardianTargetDtoBuilder b)]) =
      _$LmsGuardianTargetDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsGuardianTargetDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsGuardianTargetDto> get serializer =>
      _$LmsGuardianTargetDtoSerializer();
}

class _$LmsGuardianTargetDtoSerializer
    implements PrimitiveSerializer<LmsGuardianTargetDto> {
  @override
  final Iterable<Type> types = const [
    LmsGuardianTargetDto,
    _$LmsGuardianTargetDto
  ];

  @override
  final String wireName = r'LmsGuardianTargetDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsGuardianTargetDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'materialId';
    yield serializers.serialize(
      object.materialId,
      specifiedType: const FullType(String),
    );
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'guardianUserId';
    yield serializers.serialize(
      object.guardianUserId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'projection';
    yield serializers.serialize(
      object.projection,
      specifiedType: const FullType(LmsGuardianTargetDtoProjectionEnum),
    );
    yield r'publicationVersion';
    yield serializers.serialize(
      object.publicationVersion,
      specifiedType: const FullType(num),
    );
    yield r'releaseProfileVersion';
    yield serializers.serialize(
      object.releaseProfileVersion,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsGuardianTargetDto object, {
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
    required LmsGuardianTargetDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'materialId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.materialId = valueDes;
          break;
        case r'studentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'guardianUserId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.guardianUserId = valueDes;
          break;
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.purpose = valueDes;
          break;
        case r'projection':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsGuardianTargetDtoProjectionEnum),
          ) as LmsGuardianTargetDtoProjectionEnum;
          result.projection = valueDes;
          break;
        case r'publicationVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.publicationVersion = valueDes;
          break;
        case r'releaseProfileVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.releaseProfileVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsGuardianTargetDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsGuardianTargetDtoBuilder();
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

class LmsGuardianTargetDtoProjectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'summary')
  static const LmsGuardianTargetDtoProjectionEnum summary =
      _$lmsGuardianTargetDtoProjectionEnum_summary;
  @BuiltValueEnumConst(wireName: r'content')
  static const LmsGuardianTargetDtoProjectionEnum content =
      _$lmsGuardianTargetDtoProjectionEnum_content;

  static Serializer<LmsGuardianTargetDtoProjectionEnum> get serializer =>
      _$lmsGuardianTargetDtoProjectionEnumSerializer;

  const LmsGuardianTargetDtoProjectionEnum._(String name) : super(name);

  static BuiltSet<LmsGuardianTargetDtoProjectionEnum> get values =>
      _$lmsGuardianTargetDtoProjectionEnumValues;
  static LmsGuardianTargetDtoProjectionEnum valueOf(String name) =>
      _$lmsGuardianTargetDtoProjectionEnumValueOf(name);
}
