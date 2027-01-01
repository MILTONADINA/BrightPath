//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/owner_scheduled_cancellation_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'owner_cancellation_review_dto.g.dart';

/// OwnerCancellationReviewDto
///
/// Properties:
/// * [tenantId]
/// * [tenantName]
/// * [subscriptionId]
/// * [policyVersion]
/// * [earliestEffectiveAt]
/// * [noticeEndsAt]
/// * [appealEndsAt]
/// * [retainedPaths]
/// * [scheduled]
@BuiltValue()
abstract class OwnerCancellationReviewDto
    implements
        Built<OwnerCancellationReviewDto, OwnerCancellationReviewDtoBuilder> {
  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'tenant_name')
  String get tenantName;

  @BuiltValueField(wireName: r'subscription_id')
  String? get subscriptionId;

  @BuiltValueField(wireName: r'policy_version')
  num? get policyVersion;

  @BuiltValueField(wireName: r'earliest_effective_at')
  DateTime? get earliestEffectiveAt;

  @BuiltValueField(wireName: r'notice_ends_at')
  DateTime? get noticeEndsAt;

  @BuiltValueField(wireName: r'appeal_ends_at')
  DateTime? get appealEndsAt;

  @BuiltValueField(wireName: r'retained_paths')
  BuiltList<String> get retainedPaths;

  @BuiltValueField(wireName: r'scheduled')
  OwnerScheduledCancellationDto? get scheduled;

  OwnerCancellationReviewDto._();

  factory OwnerCancellationReviewDto(
          [void updates(OwnerCancellationReviewDtoBuilder b)]) =
      _$OwnerCancellationReviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OwnerCancellationReviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OwnerCancellationReviewDto> get serializer =>
      _$OwnerCancellationReviewDtoSerializer();
}

class _$OwnerCancellationReviewDtoSerializer
    implements PrimitiveSerializer<OwnerCancellationReviewDto> {
  @override
  final Iterable<Type> types = const [
    OwnerCancellationReviewDto,
    _$OwnerCancellationReviewDto
  ];

  @override
  final String wireName = r'OwnerCancellationReviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OwnerCancellationReviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'tenant_name';
    yield serializers.serialize(
      object.tenantName,
      specifiedType: const FullType(String),
    );
    yield r'subscription_id';
    yield object.subscriptionId == null
        ? null
        : serializers.serialize(
            object.subscriptionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'policy_version';
    yield object.policyVersion == null
        ? null
        : serializers.serialize(
            object.policyVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'earliest_effective_at';
    yield object.earliestEffectiveAt == null
        ? null
        : serializers.serialize(
            object.earliestEffectiveAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'notice_ends_at';
    yield object.noticeEndsAt == null
        ? null
        : serializers.serialize(
            object.noticeEndsAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'appeal_ends_at';
    yield object.appealEndsAt == null
        ? null
        : serializers.serialize(
            object.appealEndsAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'retained_paths';
    yield serializers.serialize(
      object.retainedPaths,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'scheduled';
    yield object.scheduled == null
        ? null
        : serializers.serialize(
            object.scheduled,
            specifiedType:
                const FullType.nullable(OwnerScheduledCancellationDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    OwnerCancellationReviewDto object, {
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
    required OwnerCancellationReviewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'tenant_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantName = valueDes;
          break;
        case r'subscription_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.subscriptionId = valueDes;
          break;
        case r'policy_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.policyVersion = valueDes;
          break;
        case r'earliest_effective_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.earliestEffectiveAt = valueDes;
          break;
        case r'notice_ends_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.noticeEndsAt = valueDes;
          break;
        case r'appeal_ends_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.appealEndsAt = valueDes;
          break;
        case r'retained_paths':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.retainedPaths.replace(valueDes);
          break;
        case r'scheduled':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType.nullable(OwnerScheduledCancellationDto),
          ) as OwnerScheduledCancellationDto?;
          if (valueDes == null) continue;
          result.scheduled.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OwnerCancellationReviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OwnerCancellationReviewDtoBuilder();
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
