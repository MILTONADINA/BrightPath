//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_learner_base_version_dto.g.dart';

/// AcademicPublicationLearnerBaseVersionDto
///
/// Properties:
/// * [learnerId]
/// * [version]
@BuiltValue()
abstract class AcademicPublicationLearnerBaseVersionDto
    implements
        Built<
          AcademicPublicationLearnerBaseVersionDto,
          AcademicPublicationLearnerBaseVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'version')
  num get version;

  AcademicPublicationLearnerBaseVersionDto._();

  factory AcademicPublicationLearnerBaseVersionDto([
    void updates(AcademicPublicationLearnerBaseVersionDtoBuilder b),
  ]) = _$AcademicPublicationLearnerBaseVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationLearnerBaseVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationLearnerBaseVersionDto> get serializer =>
      _$AcademicPublicationLearnerBaseVersionDtoSerializer();
}

class _$AcademicPublicationLearnerBaseVersionDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationLearnerBaseVersionDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationLearnerBaseVersionDto,
    _$AcademicPublicationLearnerBaseVersionDto,
  ];

  @override
  final String wireName = r'AcademicPublicationLearnerBaseVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationLearnerBaseVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationLearnerBaseVersionDto object, {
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
    required AcademicPublicationLearnerBaseVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationLearnerBaseVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationLearnerBaseVersionDtoBuilder();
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
