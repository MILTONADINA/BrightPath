//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'plan_usage_dto.g.dart';

/// PlanUsageDto
///
/// Properties:
/// * [seatsUsed]
/// * [staffCount]
/// * [smsSent]
/// * [whatsappSent]
/// * [storageGb]
/// * [periodStart]
/// * [periodEnd]
/// * [apiCalls] - Not tracked: always null
@BuiltValue()
abstract class PlanUsageDto
    implements Built<PlanUsageDto, PlanUsageDtoBuilder> {
  @BuiltValueField(wireName: r'seats_used')
  int get seatsUsed;

  @BuiltValueField(wireName: r'staff_count')
  int get staffCount;

  @BuiltValueField(wireName: r'sms_sent')
  int get smsSent;

  @BuiltValueField(wireName: r'whatsapp_sent')
  int get whatsappSent;

  @BuiltValueField(wireName: r'storage_gb')
  num get storageGb;

  @BuiltValueField(wireName: r'periodStart')
  DateTime get periodStart;

  @BuiltValueField(wireName: r'periodEnd')
  DateTime get periodEnd;

  /// Not tracked: always null
  @BuiltValueField(wireName: r'api_calls')
  int? get apiCalls;

  PlanUsageDto._();

  factory PlanUsageDto([void updates(PlanUsageDtoBuilder b)]) = _$PlanUsageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlanUsageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlanUsageDto> get serializer => _$PlanUsageDtoSerializer();
}

class _$PlanUsageDtoSerializer implements PrimitiveSerializer<PlanUsageDto> {
  @override
  final Iterable<Type> types = const [PlanUsageDto, _$PlanUsageDto];

  @override
  final String wireName = r'PlanUsageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlanUsageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'seats_used';
    yield serializers.serialize(
      object.seatsUsed,
      specifiedType: const FullType(int),
    );
    yield r'staff_count';
    yield serializers.serialize(
      object.staffCount,
      specifiedType: const FullType(int),
    );
    yield r'sms_sent';
    yield serializers.serialize(
      object.smsSent,
      specifiedType: const FullType(int),
    );
    yield r'whatsapp_sent';
    yield serializers.serialize(
      object.whatsappSent,
      specifiedType: const FullType(int),
    );
    yield r'storage_gb';
    yield serializers.serialize(
      object.storageGb,
      specifiedType: const FullType(num),
    );
    yield r'periodStart';
    yield serializers.serialize(
      object.periodStart,
      specifiedType: const FullType(DateTime),
    );
    yield r'periodEnd';
    yield serializers.serialize(
      object.periodEnd,
      specifiedType: const FullType(DateTime),
    );
    yield r'api_calls';
    yield object.apiCalls == null
        ? null
        : serializers.serialize(
            object.apiCalls,
            specifiedType: const FullType.nullable(int),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlanUsageDto object, {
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
    required PlanUsageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'seats_used':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.seatsUsed = valueDes;
          break;
        case r'staff_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.staffCount = valueDes;
          break;
        case r'sms_sent':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.smsSent = valueDes;
          break;
        case r'whatsapp_sent':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.whatsappSent = valueDes;
          break;
        case r'storage_gb':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.storageGb = valueDes;
          break;
        case r'periodStart':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.periodStart = valueDes;
          break;
        case r'periodEnd':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.periodEnd = valueDes;
          break;
        case r'api_calls':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(int),
          ) as int?;
          if (valueDes == null) continue;
          result.apiCalls = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlanUsageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlanUsageDtoBuilder();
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
