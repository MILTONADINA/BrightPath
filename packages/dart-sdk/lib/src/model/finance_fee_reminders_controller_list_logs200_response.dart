//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/fee_reminder_log_cursor_page_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_fee_reminders_controller_list_logs200_response.g.dart';

/// FinanceFeeRemindersControllerListLogs200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class FinanceFeeRemindersControllerListLogs200Response
    implements
        Built<
          FinanceFeeRemindersControllerListLogs200Response,
          FinanceFeeRemindersControllerListLogs200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  FeeReminderLogCursorPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  FinanceFeeRemindersControllerListLogs200Response._();

  factory FinanceFeeRemindersControllerListLogs200Response([
    void updates(FinanceFeeRemindersControllerListLogs200ResponseBuilder b),
  ]) = _$FinanceFeeRemindersControllerListLogs200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    FinanceFeeRemindersControllerListLogs200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceFeeRemindersControllerListLogs200Response>
  get serializer =>
      _$FinanceFeeRemindersControllerListLogs200ResponseSerializer();
}

class _$FinanceFeeRemindersControllerListLogs200ResponseSerializer
    implements
        PrimitiveSerializer<FinanceFeeRemindersControllerListLogs200Response> {
  @override
  final Iterable<Type> types = const [
    FinanceFeeRemindersControllerListLogs200Response,
    _$FinanceFeeRemindersControllerListLogs200Response,
  ];

  @override
  final String wireName = r'FinanceFeeRemindersControllerListLogs200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceFeeRemindersControllerListLogs200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(FeeReminderLogCursorPageDto),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(BrightPathResponseMeta),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceFeeRemindersControllerListLogs200Response object, {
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
    required FinanceFeeRemindersControllerListLogs200ResponseBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FeeReminderLogCursorPageDto),
                  )
                  as FeeReminderLogCursorPageDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BrightPathResponseMeta),
                  )
                  as BrightPathResponseMeta;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceFeeRemindersControllerListLogs200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceFeeRemindersControllerListLogs200ResponseBuilder();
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
