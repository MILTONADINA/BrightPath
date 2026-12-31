//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'draft_comm_quiet_hours_dto.g.dart';

/// DraftCommQuietHoursDto
///
/// Properties:
/// * [intentId]
/// * [organizationId]
/// * [channel]
/// * [windowKind]
/// * [startMinute]
/// * [endMinute]
/// * [timezone] - IANA time zone
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [reason]
@BuiltValue()
abstract class DraftCommQuietHoursDto
    implements Built<DraftCommQuietHoursDto, DraftCommQuietHoursDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'channel')
  DraftCommQuietHoursDtoChannelEnum get channel;
  // enum channelEnum {  sms,  email,  push,  in_app,  };

  @BuiltValueField(wireName: r'window_kind')
  DraftCommQuietHoursDtoWindowKindEnum get windowKind;
  // enum windowKindEnum {  none,  daily,  };

  @BuiltValueField(wireName: r'start_minute')
  num? get startMinute;

  @BuiltValueField(wireName: r'end_minute')
  num? get endMinute;

  /// IANA time zone
  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  DraftCommQuietHoursDto._();

  factory DraftCommQuietHoursDto(
          [void updates(DraftCommQuietHoursDtoBuilder b)]) =
      _$DraftCommQuietHoursDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DraftCommQuietHoursDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DraftCommQuietHoursDto> get serializer =>
      _$DraftCommQuietHoursDtoSerializer();
}

class _$DraftCommQuietHoursDtoSerializer
    implements PrimitiveSerializer<DraftCommQuietHoursDto> {
  @override
  final Iterable<Type> types = const [
    DraftCommQuietHoursDto,
    _$DraftCommQuietHoursDto
  ];

  @override
  final String wireName = r'DraftCommQuietHoursDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DraftCommQuietHoursDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
      specifiedType: const FullType(DraftCommQuietHoursDtoChannelEnum),
    );
    yield r'window_kind';
    yield serializers.serialize(
      object.windowKind,
      specifiedType: const FullType(DraftCommQuietHoursDtoWindowKindEnum),
    );
    if (object.startMinute != null) {
      yield r'start_minute';
      yield serializers.serialize(
        object.startMinute,
        specifiedType: const FullType(num),
      );
    }
    if (object.endMinute != null) {
      yield r'end_minute';
      yield serializers.serialize(
        object.endMinute,
        specifiedType: const FullType(num),
      );
    }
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
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(DateTime),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DraftCommQuietHoursDto object, {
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
    required DraftCommQuietHoursDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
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
            specifiedType: const FullType(DraftCommQuietHoursDtoChannelEnum),
          ) as DraftCommQuietHoursDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'window_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DraftCommQuietHoursDtoWindowKindEnum),
          ) as DraftCommQuietHoursDtoWindowKindEnum;
          result.windowKind = valueDes;
          break;
        case r'start_minute':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.startMinute = valueDes;
          break;
        case r'end_minute':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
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
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveTo = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DraftCommQuietHoursDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DraftCommQuietHoursDtoBuilder();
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

class DraftCommQuietHoursDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sms')
  static const DraftCommQuietHoursDtoChannelEnum sms =
      _$draftCommQuietHoursDtoChannelEnum_sms;
  @BuiltValueEnumConst(wireName: r'email')
  static const DraftCommQuietHoursDtoChannelEnum email =
      _$draftCommQuietHoursDtoChannelEnum_email;
  @BuiltValueEnumConst(wireName: r'push')
  static const DraftCommQuietHoursDtoChannelEnum push =
      _$draftCommQuietHoursDtoChannelEnum_push;
  @BuiltValueEnumConst(wireName: r'in_app')
  static const DraftCommQuietHoursDtoChannelEnum inApp =
      _$draftCommQuietHoursDtoChannelEnum_inApp;

  static Serializer<DraftCommQuietHoursDtoChannelEnum> get serializer =>
      _$draftCommQuietHoursDtoChannelEnumSerializer;

  const DraftCommQuietHoursDtoChannelEnum._(String name) : super(name);

  static BuiltSet<DraftCommQuietHoursDtoChannelEnum> get values =>
      _$draftCommQuietHoursDtoChannelEnumValues;
  static DraftCommQuietHoursDtoChannelEnum valueOf(String name) =>
      _$draftCommQuietHoursDtoChannelEnumValueOf(name);
}

class DraftCommQuietHoursDtoWindowKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const DraftCommQuietHoursDtoWindowKindEnum none =
      _$draftCommQuietHoursDtoWindowKindEnum_none;
  @BuiltValueEnumConst(wireName: r'daily')
  static const DraftCommQuietHoursDtoWindowKindEnum daily =
      _$draftCommQuietHoursDtoWindowKindEnum_daily;

  static Serializer<DraftCommQuietHoursDtoWindowKindEnum> get serializer =>
      _$draftCommQuietHoursDtoWindowKindEnumSerializer;

  const DraftCommQuietHoursDtoWindowKindEnum._(String name) : super(name);

  static BuiltSet<DraftCommQuietHoursDtoWindowKindEnum> get values =>
      _$draftCommQuietHoursDtoWindowKindEnumValues;
  static DraftCommQuietHoursDtoWindowKindEnum valueOf(String name) =>
      _$draftCommQuietHoursDtoWindowKindEnumValueOf(name);
}
