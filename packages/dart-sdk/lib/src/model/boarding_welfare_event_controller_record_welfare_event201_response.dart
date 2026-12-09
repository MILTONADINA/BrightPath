//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/boarding_welfare_event_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_welfare_event_controller_record_welfare_event201_response.g.dart';

/// BoardingWelfareEventControllerRecordWelfareEvent201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class BoardingWelfareEventControllerRecordWelfareEvent201Response
    implements
        Built<
          BoardingWelfareEventControllerRecordWelfareEvent201Response,
          BoardingWelfareEventControllerRecordWelfareEvent201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BoardingWelfareEventView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  BoardingWelfareEventControllerRecordWelfareEvent201Response._();

  factory BoardingWelfareEventControllerRecordWelfareEvent201Response([
    void updates(
      BoardingWelfareEventControllerRecordWelfareEvent201ResponseBuilder b,
    ),
  ]) = _$BoardingWelfareEventControllerRecordWelfareEvent201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    BoardingWelfareEventControllerRecordWelfareEvent201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingWelfareEventControllerRecordWelfareEvent201Response>
  get serializer =>
      _$BoardingWelfareEventControllerRecordWelfareEvent201ResponseSerializer();
}

class _$BoardingWelfareEventControllerRecordWelfareEvent201ResponseSerializer
    implements
        PrimitiveSerializer<
          BoardingWelfareEventControllerRecordWelfareEvent201Response
        > {
  @override
  final Iterable<Type> types = const [
    BoardingWelfareEventControllerRecordWelfareEvent201Response,
    _$BoardingWelfareEventControllerRecordWelfareEvent201Response,
  ];

  @override
  final String wireName =
      r'BoardingWelfareEventControllerRecordWelfareEvent201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingWelfareEventControllerRecordWelfareEvent201Response object, {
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
      specifiedType: const FullType(BoardingWelfareEventView),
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
    BoardingWelfareEventControllerRecordWelfareEvent201Response object, {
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
    required BoardingWelfareEventControllerRecordWelfareEvent201ResponseBuilder
    result,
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
                    specifiedType: const FullType(BoardingWelfareEventView),
                  )
                  as BoardingWelfareEventView;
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
  BoardingWelfareEventControllerRecordWelfareEvent201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        BoardingWelfareEventControllerRecordWelfareEvent201ResponseBuilder();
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
