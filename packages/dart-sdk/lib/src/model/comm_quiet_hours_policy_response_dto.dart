//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_quiet_hours_policy_response_dto.g.dart';

/// CommQuietHoursPolicyResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [channel]
/// * [version]
/// * [windowKind]
/// * [startMinute]
/// * [endMinute]
/// * [timezone]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [createdAt]
/// * [draftId]
/// * [signedOffBy]
/// * [signedOffAt]
/// * [signReason]
/// * [inForce] - True for the version the worker applies now
@BuiltValue()
abstract class CommQuietHoursPolicyResponseDto
    implements
        Built<CommQuietHoursPolicyResponseDto,
            CommQuietHoursPolicyResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'channel')
  String get channel;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'window_kind')
  String get windowKind;

  @BuiltValueField(wireName: r'start_minute')
  num? get startMinute;

  @BuiltValueField(wireName: r'end_minute')
  num? get endMinute;

  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'draft_id')
  String? get draftId;

  @BuiltValueField(wireName: r'signed_off_by')
  String get signedOffBy;

  @BuiltValueField(wireName: r'signed_off_at')
  DateTime get signedOffAt;

  @BuiltValueField(wireName: r'sign_reason')
  String? get signReason;

  /// True for the version the worker applies now
  @BuiltValueField(wireName: r'in_force')
  bool get inForce;

  CommQuietHoursPolicyResponseDto._();

  factory CommQuietHoursPolicyResponseDto(
          [void updates(CommQuietHoursPolicyResponseDtoBuilder b)]) =
      _$CommQuietHoursPolicyResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommQuietHoursPolicyResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommQuietHoursPolicyResponseDto> get serializer =>
      _$CommQuietHoursPolicyResponseDtoSerializer();
}

class _$CommQuietHoursPolicyResponseDtoSerializer
    implements PrimitiveSerializer<CommQuietHoursPolicyResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommQuietHoursPolicyResponseDto,
    _$CommQuietHoursPolicyResponseDto
  ];

  @override
  final String wireName = r'CommQuietHoursPolicyResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommQuietHoursPolicyResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'window_kind';
    yield serializers.serialize(
      object.windowKind,
      specifiedType: const FullType(String),
    );
    yield r'start_minute';
    yield object.startMinute == null
        ? null
        : serializers.serialize(
            object.startMinute,
            specifiedType: const FullType.nullable(num),
          );
    yield r'end_minute';
    yield object.endMinute == null
        ? null
        : serializers.serialize(
            object.endMinute,
            specifiedType: const FullType.nullable(num),
          );
    yield r'timezone';
    yield serializers.serialize(
      object.timezone,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'draft_id';
    yield object.draftId == null
        ? null
        : serializers.serialize(
            object.draftId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'signed_off_by';
    yield serializers.serialize(
      object.signedOffBy,
      specifiedType: const FullType(String),
    );
    yield r'signed_off_at';
    yield serializers.serialize(
      object.signedOffAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'sign_reason';
    yield object.signReason == null
        ? null
        : serializers.serialize(
            object.signReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'in_force';
    yield serializers.serialize(
      object.inForce,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommQuietHoursPolicyResponseDto object, {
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
    required CommQuietHoursPolicyResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'channel':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.channel = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'window_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.windowKind = valueDes;
          break;
        case r'start_minute':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.startMinute = valueDes;
          break;
        case r'end_minute':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.endMinute = valueDes;
          break;
        case r'timezone':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.timezone = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'draft_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.draftId = valueDes;
          break;
        case r'signed_off_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.signedOffBy = valueDes;
          break;
        case r'signed_off_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.signedOffAt = valueDes;
          break;
        case r'sign_reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.signReason = valueDes;
          break;
        case r'in_force':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.inForce = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommQuietHoursPolicyResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommQuietHoursPolicyResponseDtoBuilder();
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
