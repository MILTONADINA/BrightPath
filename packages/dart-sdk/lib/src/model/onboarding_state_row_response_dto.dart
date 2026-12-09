//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'onboarding_state_row_response_dto.g.dart';

/// OnboardingStateRowResponseDto
///
/// Properties:
/// * [id]
/// * [userId]
/// * [tenantId]
/// * [persona]
/// * [currentStep]
/// * [totalSteps]
/// * [completedSteps]
/// * [correlationId]
/// * [metadata]
/// * [startedAt]
/// * [completedAt]
/// * [lastUpdatedAt]
/// * [createdAt]
/// * [skippedSteps]
@BuiltValue()
abstract class OnboardingStateRowResponseDto
    implements
        Built<
          OnboardingStateRowResponseDto,
          OnboardingStateRowResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'user_id')
  String get userId;

  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  @BuiltValueField(wireName: r'persona')
  String get persona;

  @BuiltValueField(wireName: r'current_step')
  int? get currentStep;

  @BuiltValueField(wireName: r'total_steps')
  int? get totalSteps;

  @BuiltValueField(wireName: r'completed_steps')
  BuiltList<String> get completedSteps;

  @BuiltValueField(wireName: r'correlation_id')
  String? get correlationId;

  @BuiltValueField(wireName: r'metadata')
  BuiltMap<String, JsonObject?>? get metadata;

  @BuiltValueField(wireName: r'started_at')
  DateTime? get startedAt;

  @BuiltValueField(wireName: r'completed_at')
  DateTime? get completedAt;

  @BuiltValueField(wireName: r'last_updated_at')
  DateTime? get lastUpdatedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  @BuiltValueField(wireName: r'skipped_steps')
  BuiltList<JsonObject?>? get skippedSteps;

  OnboardingStateRowResponseDto._();

  factory OnboardingStateRowResponseDto([
    void updates(OnboardingStateRowResponseDtoBuilder b),
  ]) = _$OnboardingStateRowResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OnboardingStateRowResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OnboardingStateRowResponseDto> get serializer =>
      _$OnboardingStateRowResponseDtoSerializer();
}

class _$OnboardingStateRowResponseDtoSerializer
    implements PrimitiveSerializer<OnboardingStateRowResponseDto> {
  @override
  final Iterable<Type> types = const [
    OnboardingStateRowResponseDto,
    _$OnboardingStateRowResponseDto,
  ];

  @override
  final String wireName = r'OnboardingStateRowResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OnboardingStateRowResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'user_id';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield object.tenantId == null
        ? null
        : serializers.serialize(
            object.tenantId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'persona';
    yield serializers.serialize(
      object.persona,
      specifiedType: const FullType(String),
    );
    yield r'current_step';
    yield object.currentStep == null
        ? null
        : serializers.serialize(
            object.currentStep,
            specifiedType: const FullType.nullable(int),
          );
    yield r'total_steps';
    yield object.totalSteps == null
        ? null
        : serializers.serialize(
            object.totalSteps,
            specifiedType: const FullType.nullable(int),
          );
    yield r'completed_steps';
    yield serializers.serialize(
      object.completedSteps,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'correlation_id';
    yield object.correlationId == null
        ? null
        : serializers.serialize(
            object.correlationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'metadata';
    yield object.metadata == null
        ? null
        : serializers.serialize(
            object.metadata,
            specifiedType: const FullType.nullable(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          );
    yield r'started_at';
    yield object.startedAt == null
        ? null
        : serializers.serialize(
            object.startedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'completed_at';
    yield object.completedAt == null
        ? null
        : serializers.serialize(
            object.completedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'last_updated_at';
    yield object.lastUpdatedAt == null
        ? null
        : serializers.serialize(
            object.lastUpdatedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield object.createdAt == null
        ? null
        : serializers.serialize(
            object.createdAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'skipped_steps';
    yield object.skippedSteps == null
        ? null
        : serializers.serialize(
            object.skippedSteps,
            specifiedType: const FullType.nullable(BuiltList, [
              FullType.nullable(JsonObject),
            ]),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    OnboardingStateRowResponseDto object, {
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
    required OnboardingStateRowResponseDtoBuilder result,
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
        case r'user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.tenantId = valueDes;
          break;
        case r'persona':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.persona = valueDes;
          break;
        case r'current_step':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.currentStep = valueDes;
          break;
        case r'total_steps':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.totalSteps = valueDes;
          break;
        case r'completed_steps':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.completedSteps.replace(valueDes);
          break;
        case r'correlation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correlationId = valueDes;
          break;
        case r'metadata':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>?;
          if (valueDes == null) continue;
          result.metadata.replace(valueDes);
          break;
        case r'started_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.startedAt = valueDes;
          break;
        case r'completed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.completedAt = valueDes;
          break;
        case r'last_updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.lastUpdatedAt = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.createdAt = valueDes;
          break;
        case r'skipped_steps':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltList, [
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject?>?;
          if (valueDes == null) continue;
          result.skippedSteps.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OnboardingStateRowResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OnboardingStateRowResponseDtoBuilder();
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
