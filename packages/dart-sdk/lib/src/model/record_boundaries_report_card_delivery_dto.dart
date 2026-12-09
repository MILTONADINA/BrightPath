//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_report_card_delivery_dto.g.dart';

/// RecordBoundariesReportCardDeliveryDto
///
/// Properties:
/// * [channel]
/// * [state]
/// * [failureCode]
/// * [recordedAt]
@BuiltValue()
abstract class RecordBoundariesReportCardDeliveryDto
    implements
        Built<
          RecordBoundariesReportCardDeliveryDto,
          RecordBoundariesReportCardDeliveryDtoBuilder
        > {
  @BuiltValueField(wireName: r'channel')
  String get channel;

  @BuiltValueField(wireName: r'state')
  RecordBoundariesReportCardDeliveryDtoStateEnum get state;
  // enum stateEnum {  PENDING,  SENT,  FAILED,  };

  @BuiltValueField(wireName: r'failure_code')
  String? get failureCode;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  RecordBoundariesReportCardDeliveryDto._();

  factory RecordBoundariesReportCardDeliveryDto([
    void updates(RecordBoundariesReportCardDeliveryDtoBuilder b),
  ]) = _$RecordBoundariesReportCardDeliveryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesReportCardDeliveryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesReportCardDeliveryDto> get serializer =>
      _$RecordBoundariesReportCardDeliveryDtoSerializer();
}

class _$RecordBoundariesReportCardDeliveryDtoSerializer
    implements PrimitiveSerializer<RecordBoundariesReportCardDeliveryDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesReportCardDeliveryDto,
    _$RecordBoundariesReportCardDeliveryDto,
  ];

  @override
  final String wireName = r'RecordBoundariesReportCardDeliveryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesReportCardDeliveryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        RecordBoundariesReportCardDeliveryDtoStateEnum,
      ),
    );
    yield r'failure_code';
    yield object.failureCode == null
        ? null
        : serializers.serialize(
            object.failureCode,
            specifiedType: const FullType.nullable(String),
          );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesReportCardDeliveryDto object, {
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
    required RecordBoundariesReportCardDeliveryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.channel = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesReportCardDeliveryDtoStateEnum,
                    ),
                  )
                  as RecordBoundariesReportCardDeliveryDtoStateEnum;
          result.state = valueDes;
          break;
        case r'failure_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.failureCode = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesReportCardDeliveryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesReportCardDeliveryDtoBuilder();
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

class RecordBoundariesReportCardDeliveryDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const RecordBoundariesReportCardDeliveryDtoStateEnum PENDING =
      _$recordBoundariesReportCardDeliveryDtoStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'SENT')
  static const RecordBoundariesReportCardDeliveryDtoStateEnum SENT =
      _$recordBoundariesReportCardDeliveryDtoStateEnum_SENT;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const RecordBoundariesReportCardDeliveryDtoStateEnum FAILED =
      _$recordBoundariesReportCardDeliveryDtoStateEnum_FAILED;

  static Serializer<RecordBoundariesReportCardDeliveryDtoStateEnum>
  get serializer => _$recordBoundariesReportCardDeliveryDtoStateEnumSerializer;

  const RecordBoundariesReportCardDeliveryDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesReportCardDeliveryDtoStateEnum> get values =>
      _$recordBoundariesReportCardDeliveryDtoStateEnumValues;
  static RecordBoundariesReportCardDeliveryDtoStateEnum valueOf(String name) =>
      _$recordBoundariesReportCardDeliveryDtoStateEnumValueOf(name);
}
