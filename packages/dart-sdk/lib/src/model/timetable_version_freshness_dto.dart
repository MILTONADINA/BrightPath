//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/timetable_version_withdrawal_notice_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_freshness_dto.g.dart';

/// TimetableVersionFreshnessDto
///
/// Properties:
/// * [state]
/// * [observedAt] - Server observation time of the authorization
/// * [publishedAt]
/// * [custodyMinutes]
/// * [custodyExpiresAt]
/// * [cacheExpired] - True when the caller cache is older than the custody boundary
/// * [withdrawal]
@BuiltValue()
abstract class TimetableVersionFreshnessDto
    implements
        Built<
          TimetableVersionFreshnessDto,
          TimetableVersionFreshnessDtoBuilder
        > {
  @BuiltValueField(wireName: r'state')
  TimetableVersionFreshnessDtoStateEnum get state;
  // enum stateEnum {  live,  withdrawal_scheduled,  };

  /// Server observation time of the authorization
  @BuiltValueField(wireName: r'observed_at')
  DateTime get observedAt;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'custody_minutes')
  num? get custodyMinutes;

  @BuiltValueField(wireName: r'custody_expires_at')
  DateTime? get custodyExpiresAt;

  /// True when the caller cache is older than the custody boundary
  @BuiltValueField(wireName: r'cache_expired')
  bool get cacheExpired;

  @BuiltValueField(wireName: r'withdrawal')
  TimetableVersionWithdrawalNoticeDto? get withdrawal;

  TimetableVersionFreshnessDto._();

  factory TimetableVersionFreshnessDto([
    void updates(TimetableVersionFreshnessDtoBuilder b),
  ]) = _$TimetableVersionFreshnessDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionFreshnessDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionFreshnessDto> get serializer =>
      _$TimetableVersionFreshnessDtoSerializer();
}

class _$TimetableVersionFreshnessDtoSerializer
    implements PrimitiveSerializer<TimetableVersionFreshnessDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionFreshnessDto,
    _$TimetableVersionFreshnessDto,
  ];

  @override
  final String wireName = r'TimetableVersionFreshnessDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionFreshnessDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TimetableVersionFreshnessDtoStateEnum),
    );
    yield r'observed_at';
    yield serializers.serialize(
      object.observedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'published_at';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'custody_minutes';
    yield object.custodyMinutes == null
        ? null
        : serializers.serialize(
            object.custodyMinutes,
            specifiedType: const FullType.nullable(num),
          );
    yield r'custody_expires_at';
    yield object.custodyExpiresAt == null
        ? null
        : serializers.serialize(
            object.custodyExpiresAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'cache_expired';
    yield serializers.serialize(
      object.cacheExpired,
      specifiedType: const FullType(bool),
    );
    yield r'withdrawal';
    yield object.withdrawal == null
        ? null
        : serializers.serialize(
            object.withdrawal,
            specifiedType: const FullType.nullable(
              TimetableVersionWithdrawalNoticeDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionFreshnessDto object, {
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
    required TimetableVersionFreshnessDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TimetableVersionFreshnessDtoStateEnum,
                    ),
                  )
                  as TimetableVersionFreshnessDtoStateEnum;
          result.state = valueDes;
          break;
        case r'observed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.observedAt = valueDes;
          break;
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
          break;
        case r'custody_minutes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.custodyMinutes = valueDes;
          break;
        case r'custody_expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.custodyExpiresAt = valueDes;
          break;
        case r'cache_expired':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.cacheExpired = valueDes;
          break;
        case r'withdrawal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TimetableVersionWithdrawalNoticeDto,
                    ),
                  )
                  as TimetableVersionWithdrawalNoticeDto?;
          if (valueDes == null) continue;
          result.withdrawal.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableVersionFreshnessDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionFreshnessDtoBuilder();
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

class TimetableVersionFreshnessDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'live')
  static const TimetableVersionFreshnessDtoStateEnum live =
      _$timetableVersionFreshnessDtoStateEnum_live;
  @BuiltValueEnumConst(wireName: r'withdrawal_scheduled')
  static const TimetableVersionFreshnessDtoStateEnum withdrawalScheduled =
      _$timetableVersionFreshnessDtoStateEnum_withdrawalScheduled;

  static Serializer<TimetableVersionFreshnessDtoStateEnum> get serializer =>
      _$timetableVersionFreshnessDtoStateEnumSerializer;

  const TimetableVersionFreshnessDtoStateEnum._(String name) : super(name);

  static BuiltSet<TimetableVersionFreshnessDtoStateEnum> get values =>
      _$timetableVersionFreshnessDtoStateEnumValues;
  static TimetableVersionFreshnessDtoStateEnum valueOf(String name) =>
      _$timetableVersionFreshnessDtoStateEnumValueOf(name);
}
