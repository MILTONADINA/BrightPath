//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_communication_consent_dto.g.dart';

/// AlumniCommunicationConsentDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency)
/// * [channel]
/// * [granted] - true grants, false withdraws
/// * [maxPerPeriod]
/// * [period]
@BuiltValue()
abstract class AlumniCommunicationConsentDto
    implements
        Built<
          AlumniCommunicationConsentDto,
          AlumniCommunicationConsentDtoBuilder
        > {
  /// Client intent id (idempotency)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'channel')
  AlumniCommunicationConsentDtoChannelEnum get channel;
  // enum channelEnum {  EMAIL,  SMS,  WHATSAPP,  };

  /// true grants, false withdraws
  @BuiltValueField(wireName: r'granted')
  bool get granted;

  @BuiltValueField(wireName: r'max_per_period')
  num? get maxPerPeriod;

  @BuiltValueField(wireName: r'period')
  AlumniCommunicationConsentDtoPeriodEnum? get period;
  // enum periodEnum {  WEEK,  MONTH,  QUARTER,  };

  AlumniCommunicationConsentDto._();

  factory AlumniCommunicationConsentDto([
    void updates(AlumniCommunicationConsentDtoBuilder b),
  ]) = _$AlumniCommunicationConsentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniCommunicationConsentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniCommunicationConsentDto> get serializer =>
      _$AlumniCommunicationConsentDtoSerializer();
}

class _$AlumniCommunicationConsentDtoSerializer
    implements PrimitiveSerializer<AlumniCommunicationConsentDto> {
  @override
  final Iterable<Type> types = const [
    AlumniCommunicationConsentDto,
    _$AlumniCommunicationConsentDto,
  ];

  @override
  final String wireName = r'AlumniCommunicationConsentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniCommunicationConsentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(AlumniCommunicationConsentDtoChannelEnum),
    );
    yield r'granted';
    yield serializers.serialize(
      object.granted,
      specifiedType: const FullType(bool),
    );
    if (object.maxPerPeriod != null) {
      yield r'max_per_period';
      yield serializers.serialize(
        object.maxPerPeriod,
        specifiedType: const FullType(num),
      );
    }
    if (object.period != null) {
      yield r'period';
      yield serializers.serialize(
        object.period,
        specifiedType: const FullType(AlumniCommunicationConsentDtoPeriodEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniCommunicationConsentDto object, {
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
    required AlumniCommunicationConsentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniCommunicationConsentDtoChannelEnum,
                    ),
                  )
                  as AlumniCommunicationConsentDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'granted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.granted = valueDes;
          break;
        case r'max_per_period':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxPerPeriod = valueDes;
          break;
        case r'period':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniCommunicationConsentDtoPeriodEnum,
                    ),
                  )
                  as AlumniCommunicationConsentDtoPeriodEnum;
          result.period = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniCommunicationConsentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniCommunicationConsentDtoBuilder();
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

class AlumniCommunicationConsentDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'EMAIL')
  static const AlumniCommunicationConsentDtoChannelEnum EMAIL =
      _$alumniCommunicationConsentDtoChannelEnum_EMAIL;
  @BuiltValueEnumConst(wireName: r'SMS')
  static const AlumniCommunicationConsentDtoChannelEnum SMS =
      _$alumniCommunicationConsentDtoChannelEnum_SMS;
  @BuiltValueEnumConst(wireName: r'WHATSAPP')
  static const AlumniCommunicationConsentDtoChannelEnum WHATSAPP =
      _$alumniCommunicationConsentDtoChannelEnum_WHATSAPP;

  static Serializer<AlumniCommunicationConsentDtoChannelEnum> get serializer =>
      _$alumniCommunicationConsentDtoChannelEnumSerializer;

  const AlumniCommunicationConsentDtoChannelEnum._(String name) : super(name);

  static BuiltSet<AlumniCommunicationConsentDtoChannelEnum> get values =>
      _$alumniCommunicationConsentDtoChannelEnumValues;
  static AlumniCommunicationConsentDtoChannelEnum valueOf(String name) =>
      _$alumniCommunicationConsentDtoChannelEnumValueOf(name);
}

class AlumniCommunicationConsentDtoPeriodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'WEEK')
  static const AlumniCommunicationConsentDtoPeriodEnum WEEK =
      _$alumniCommunicationConsentDtoPeriodEnum_WEEK;
  @BuiltValueEnumConst(wireName: r'MONTH')
  static const AlumniCommunicationConsentDtoPeriodEnum MONTH =
      _$alumniCommunicationConsentDtoPeriodEnum_MONTH;
  @BuiltValueEnumConst(wireName: r'QUARTER')
  static const AlumniCommunicationConsentDtoPeriodEnum QUARTER =
      _$alumniCommunicationConsentDtoPeriodEnum_QUARTER;

  static Serializer<AlumniCommunicationConsentDtoPeriodEnum> get serializer =>
      _$alumniCommunicationConsentDtoPeriodEnumSerializer;

  const AlumniCommunicationConsentDtoPeriodEnum._(String name) : super(name);

  static BuiltSet<AlumniCommunicationConsentDtoPeriodEnum> get values =>
      _$alumniCommunicationConsentDtoPeriodEnumValues;
  static AlumniCommunicationConsentDtoPeriodEnum valueOf(String name) =>
      _$alumniCommunicationConsentDtoPeriodEnumValueOf(name);
}
