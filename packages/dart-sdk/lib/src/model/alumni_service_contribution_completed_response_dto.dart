//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_service_contribution_completed_response_dto.g.dart';

/// AlumniServiceContributionCompletedResponseDto
///
/// Properties:
/// * [id] - Completion evidence id
/// * [state]
/// * [indeterminateAgeSeconds] - Seconds since the scheduled time while incomplete; null when completed or replayed
@BuiltValue()
abstract class AlumniServiceContributionCompletedResponseDto
    implements
        Built<
          AlumniServiceContributionCompletedResponseDto,
          AlumniServiceContributionCompletedResponseDtoBuilder
        > {
  /// Completion evidence id
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  AlumniServiceContributionCompletedResponseDtoStateEnum get state;
  // enum stateEnum {  COMPLETED_EVIDENCED,  SCHEDULED,  };

  /// Seconds since the scheduled time while incomplete; null when completed or replayed
  @BuiltValueField(wireName: r'indeterminate_age_seconds')
  int? get indeterminateAgeSeconds;

  AlumniServiceContributionCompletedResponseDto._();

  factory AlumniServiceContributionCompletedResponseDto([
    void updates(AlumniServiceContributionCompletedResponseDtoBuilder b),
  ]) = _$AlumniServiceContributionCompletedResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniServiceContributionCompletedResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniServiceContributionCompletedResponseDto>
  get serializer => _$AlumniServiceContributionCompletedResponseDtoSerializer();
}

class _$AlumniServiceContributionCompletedResponseDtoSerializer
    implements
        PrimitiveSerializer<AlumniServiceContributionCompletedResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniServiceContributionCompletedResponseDto,
    _$AlumniServiceContributionCompletedResponseDto,
  ];

  @override
  final String wireName = r'AlumniServiceContributionCompletedResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniServiceContributionCompletedResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        AlumniServiceContributionCompletedResponseDtoStateEnum,
      ),
    );
    yield r'indeterminate_age_seconds';
    yield object.indeterminateAgeSeconds == null
        ? null
        : serializers.serialize(
            object.indeterminateAgeSeconds,
            specifiedType: const FullType.nullable(int),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniServiceContributionCompletedResponseDto object, {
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
    required AlumniServiceContributionCompletedResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniServiceContributionCompletedResponseDtoStateEnum,
                    ),
                  )
                  as AlumniServiceContributionCompletedResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'indeterminate_age_seconds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.indeterminateAgeSeconds = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniServiceContributionCompletedResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniServiceContributionCompletedResponseDtoBuilder();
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

class AlumniServiceContributionCompletedResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COMPLETED_EVIDENCED')
  static const AlumniServiceContributionCompletedResponseDtoStateEnum
  COMPLETED_EVIDENCED =
      _$alumniServiceContributionCompletedResponseDtoStateEnum_COMPLETED_EVIDENCED;
  @BuiltValueEnumConst(wireName: r'SCHEDULED')
  static const AlumniServiceContributionCompletedResponseDtoStateEnum
  SCHEDULED =
      _$alumniServiceContributionCompletedResponseDtoStateEnum_SCHEDULED;

  static Serializer<AlumniServiceContributionCompletedResponseDtoStateEnum>
  get serializer =>
      _$alumniServiceContributionCompletedResponseDtoStateEnumSerializer;

  const AlumniServiceContributionCompletedResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<AlumniServiceContributionCompletedResponseDtoStateEnum>
  get values => _$alumniServiceContributionCompletedResponseDtoStateEnumValues;
  static AlumniServiceContributionCompletedResponseDtoStateEnum valueOf(
    String name,
  ) => _$alumniServiceContributionCompletedResponseDtoStateEnumValueOf(name);
}
