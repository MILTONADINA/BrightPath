//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_view_cache_policy_dto.g.dart';

/// RecordViewCachePolicyDto
///
/// Properties:
/// * [viewKey]
/// * [expectedVersion] - Latest policy version for this view the caller read (0 when none); a stale value is refused
/// * [cacheEnabled] - Whether this view may be cached at all
/// * [maxStaleSeconds]
/// * [maxExposureSeconds] - Maximum exposure window; must not be shorter than the stale window
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class RecordViewCachePolicyDto
    implements
        Built<RecordViewCachePolicyDto, RecordViewCachePolicyDtoBuilder> {
  @BuiltValueField(wireName: r'view_key')
  RecordViewCachePolicyDtoViewKeyEnum get viewKey;
  // enum viewKeyEnum {  exam_periods,  exam_timetable,  };

  /// Latest policy version for this view the caller read (0 when none); a stale value is refused
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// Whether this view may be cached at all
  @BuiltValueField(wireName: r'cache_enabled')
  bool get cacheEnabled;

  @BuiltValueField(wireName: r'max_stale_seconds')
  num get maxStaleSeconds;

  /// Maximum exposure window; must not be shorter than the stale window
  @BuiltValueField(wireName: r'max_exposure_seconds')
  num get maxExposureSeconds;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordViewCachePolicyDto._();

  factory RecordViewCachePolicyDto([
    void updates(RecordViewCachePolicyDtoBuilder b),
  ]) = _$RecordViewCachePolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordViewCachePolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordViewCachePolicyDto> get serializer =>
      _$RecordViewCachePolicyDtoSerializer();
}

class _$RecordViewCachePolicyDtoSerializer
    implements PrimitiveSerializer<RecordViewCachePolicyDto> {
  @override
  final Iterable<Type> types = const [
    RecordViewCachePolicyDto,
    _$RecordViewCachePolicyDto,
  ];

  @override
  final String wireName = r'RecordViewCachePolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordViewCachePolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'view_key';
    yield serializers.serialize(
      object.viewKey,
      specifiedType: const FullType(RecordViewCachePolicyDtoViewKeyEnum),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'cache_enabled';
    yield serializers.serialize(
      object.cacheEnabled,
      specifiedType: const FullType(bool),
    );
    yield r'max_stale_seconds';
    yield serializers.serialize(
      object.maxStaleSeconds,
      specifiedType: const FullType(num),
    );
    yield r'max_exposure_seconds';
    yield serializers.serialize(
      object.maxExposureSeconds,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordViewCachePolicyDto object, {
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
    required RecordViewCachePolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'view_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordViewCachePolicyDtoViewKeyEnum,
                    ),
                  )
                  as RecordViewCachePolicyDtoViewKeyEnum;
          result.viewKey = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'cache_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.cacheEnabled = valueDes;
          break;
        case r'max_stale_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxStaleSeconds = valueDes;
          break;
        case r'max_exposure_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxExposureSeconds = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordViewCachePolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordViewCachePolicyDtoBuilder();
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

class RecordViewCachePolicyDtoViewKeyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'exam_periods')
  static const RecordViewCachePolicyDtoViewKeyEnum examPeriods =
      _$recordViewCachePolicyDtoViewKeyEnum_examPeriods;
  @BuiltValueEnumConst(wireName: r'exam_timetable')
  static const RecordViewCachePolicyDtoViewKeyEnum examTimetable =
      _$recordViewCachePolicyDtoViewKeyEnum_examTimetable;

  static Serializer<RecordViewCachePolicyDtoViewKeyEnum> get serializer =>
      _$recordViewCachePolicyDtoViewKeyEnumSerializer;

  const RecordViewCachePolicyDtoViewKeyEnum._(String name) : super(name);

  static BuiltSet<RecordViewCachePolicyDtoViewKeyEnum> get values =>
      _$recordViewCachePolicyDtoViewKeyEnumValues;
  static RecordViewCachePolicyDtoViewKeyEnum valueOf(String name) =>
      _$recordViewCachePolicyDtoViewKeyEnumValueOf(name);
}
