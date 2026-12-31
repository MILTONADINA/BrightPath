//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_media_write_dto.g.dart';

/// LmsMediaWriteDto
///
/// Properties:
/// * [schoolId]
/// * [intentId]
/// * [baseVersion]
/// * [preparedBy]
/// * [reason]
/// * [evidenceRef]
/// * [materialId]
/// * [profileId]
/// * [artifactHash]
/// * [measurementId]
@BuiltValue()
abstract class LmsMediaWriteDto
    implements Built<LmsMediaWriteDto, LmsMediaWriteDtoBuilder> {
  @BuiltValueField(wireName: r'schoolId')
  String get schoolId;

  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  @BuiltValueField(wireName: r'baseVersion')
  num get baseVersion;

  @BuiltValueField(wireName: r'preparedBy')
  String get preparedBy;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidenceRef')
  String get evidenceRef;

  @BuiltValueField(wireName: r'materialId')
  String get materialId;

  @BuiltValueField(wireName: r'profileId')
  String get profileId;

  @BuiltValueField(wireName: r'artifactHash')
  String get artifactHash;

  @BuiltValueField(wireName: r'measurementId')
  String get measurementId;

  LmsMediaWriteDto._();

  factory LmsMediaWriteDto([void updates(LmsMediaWriteDtoBuilder b)]) =
      _$LmsMediaWriteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsMediaWriteDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsMediaWriteDto> get serializer =>
      _$LmsMediaWriteDtoSerializer();
}

class _$LmsMediaWriteDtoSerializer
    implements PrimitiveSerializer<LmsMediaWriteDto> {
  @override
  final Iterable<Type> types = const [LmsMediaWriteDto, _$LmsMediaWriteDto];

  @override
  final String wireName = r'LmsMediaWriteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsMediaWriteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'schoolId';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'baseVersion';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'preparedBy';
    yield serializers.serialize(
      object.preparedBy,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidenceRef';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'materialId';
    yield serializers.serialize(
      object.materialId,
      specifiedType: const FullType(String),
    );
    yield r'profileId';
    yield serializers.serialize(
      object.profileId,
      specifiedType: const FullType(String),
    );
    yield r'artifactHash';
    yield serializers.serialize(
      object.artifactHash,
      specifiedType: const FullType(String),
    );
    yield r'measurementId';
    yield serializers.serialize(
      object.measurementId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsMediaWriteDto object, {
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
    required LmsMediaWriteDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'schoolId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.schoolId = valueDes;
          break;
        case r'intentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'baseVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        case r'preparedBy':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.preparedBy = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidenceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'materialId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.materialId = valueDes;
          break;
        case r'profileId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.profileId = valueDes;
          break;
        case r'artifactHash':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.artifactHash = valueDes;
          break;
        case r'measurementId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.measurementId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsMediaWriteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsMediaWriteDtoBuilder();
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
