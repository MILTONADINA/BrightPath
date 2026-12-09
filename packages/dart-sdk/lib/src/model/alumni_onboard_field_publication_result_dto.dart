//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_onboard_field_publication_result_dto.g.dart';

/// AlumniOnboardFieldPublicationResultDto
///
/// Properties:
/// * [field]
/// * [effectiveAudience]
/// * [requiresReview]
/// * [version]
@BuiltValue()
abstract class AlumniOnboardFieldPublicationResultDto
    implements
        Built<
          AlumniOnboardFieldPublicationResultDto,
          AlumniOnboardFieldPublicationResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'field')
  String get field;

  @BuiltValueField(wireName: r'effective_audience')
  String get effectiveAudience;

  @BuiltValueField(wireName: r'requires_review')
  bool get requiresReview;

  @BuiltValueField(wireName: r'version')
  int get version;

  AlumniOnboardFieldPublicationResultDto._();

  factory AlumniOnboardFieldPublicationResultDto([
    void updates(AlumniOnboardFieldPublicationResultDtoBuilder b),
  ]) = _$AlumniOnboardFieldPublicationResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOnboardFieldPublicationResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOnboardFieldPublicationResultDto> get serializer =>
      _$AlumniOnboardFieldPublicationResultDtoSerializer();
}

class _$AlumniOnboardFieldPublicationResultDtoSerializer
    implements PrimitiveSerializer<AlumniOnboardFieldPublicationResultDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOnboardFieldPublicationResultDto,
    _$AlumniOnboardFieldPublicationResultDto,
  ];

  @override
  final String wireName = r'AlumniOnboardFieldPublicationResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOnboardFieldPublicationResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'field';
    yield serializers.serialize(
      object.field,
      specifiedType: const FullType(String),
    );
    yield r'effective_audience';
    yield serializers.serialize(
      object.effectiveAudience,
      specifiedType: const FullType(String),
    );
    yield r'requires_review';
    yield serializers.serialize(
      object.requiresReview,
      specifiedType: const FullType(bool),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOnboardFieldPublicationResultDto object, {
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
    required AlumniOnboardFieldPublicationResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'field':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.field = valueDes;
          break;
        case r'effective_audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveAudience = valueDes;
          break;
        case r'requires_review':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.requiresReview = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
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
  AlumniOnboardFieldPublicationResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOnboardFieldPublicationResultDtoBuilder();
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
