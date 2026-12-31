//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'quiet_hours_in_force_dto.g.dart';

/// QuietHoursInForceDto
///
/// Properties:
/// * [policyId]
/// * [version]
/// * [receiptId]
/// * [timezone]
/// * [startMinute]
/// * [endMinute]
/// * [effectiveFrom]
/// * [effectiveUntil]
@BuiltValue()
abstract class QuietHoursInForceDto
    implements Built<QuietHoursInForceDto, QuietHoursInForceDtoBuilder> {
  @BuiltValueField(wireName: r'policyId')
  String? get policyId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'receiptId')
  String get receiptId;

  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  @BuiltValueField(wireName: r'startMinute')
  num get startMinute;

  @BuiltValueField(wireName: r'endMinute')
  num get endMinute;

  @BuiltValueField(wireName: r'effectiveFrom')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'effectiveUntil')
  String? get effectiveUntil;

  QuietHoursInForceDto._();

  factory QuietHoursInForceDto([void updates(QuietHoursInForceDtoBuilder b)]) =
      _$QuietHoursInForceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(QuietHoursInForceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<QuietHoursInForceDto> get serializer =>
      _$QuietHoursInForceDtoSerializer();
}

class _$QuietHoursInForceDtoSerializer
    implements PrimitiveSerializer<QuietHoursInForceDto> {
  @override
  final Iterable<Type> types = const [
    QuietHoursInForceDto,
    _$QuietHoursInForceDto
  ];

  @override
  final String wireName = r'QuietHoursInForceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    QuietHoursInForceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'policyId';
    yield object.policyId == null
        ? null
        : serializers.serialize(
            object.policyId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'receiptId';
    yield serializers.serialize(
      object.receiptId,
      specifiedType: const FullType(String),
    );
    yield r'timezone';
    yield serializers.serialize(
      object.timezone,
      specifiedType: const FullType(String),
    );
    yield r'startMinute';
    yield serializers.serialize(
      object.startMinute,
      specifiedType: const FullType(num),
    );
    yield r'endMinute';
    yield serializers.serialize(
      object.endMinute,
      specifiedType: const FullType(num),
    );
    yield r'effectiveFrom';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'effectiveUntil';
    yield object.effectiveUntil == null
        ? null
        : serializers.serialize(
            object.effectiveUntil,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    QuietHoursInForceDto object, {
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
    required QuietHoursInForceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'policyId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.policyId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'receiptId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.receiptId = valueDes;
          break;
        case r'timezone':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.timezone = valueDes;
          break;
        case r'startMinute':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.startMinute = valueDes;
          break;
        case r'endMinute':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.endMinute = valueDes;
          break;
        case r'effectiveFrom':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveFrom = valueDes;
          break;
        case r'effectiveUntil':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.effectiveUntil = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  QuietHoursInForceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = QuietHoursInForceDtoBuilder();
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
