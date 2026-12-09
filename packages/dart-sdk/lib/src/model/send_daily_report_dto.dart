//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'send_daily_report_dto.g.dart';

/// SendDailyReportDto
///
/// Properties:
/// * [date] - Report date (ISO 8601)
@BuiltValue()
abstract class SendDailyReportDto
    implements Built<SendDailyReportDto, SendDailyReportDtoBuilder> {
  /// Report date (ISO 8601)
  @BuiltValueField(wireName: r'date')
  String get date;

  SendDailyReportDto._();

  factory SendDailyReportDto([void updates(SendDailyReportDtoBuilder b)]) =
      _$SendDailyReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SendDailyReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SendDailyReportDto> get serializer =>
      _$SendDailyReportDtoSerializer();
}

class _$SendDailyReportDtoSerializer
    implements PrimitiveSerializer<SendDailyReportDto> {
  @override
  final Iterable<Type> types = const [SendDailyReportDto, _$SendDailyReportDto];

  @override
  final String wireName = r'SendDailyReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SendDailyReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'date';
    yield serializers.serialize(
      object.date,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SendDailyReportDto object, {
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
    required SendDailyReportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.date = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SendDailyReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SendDailyReportDtoBuilder();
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
