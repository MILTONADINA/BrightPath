//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/boarding_roll_call_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_roll_call_controller_open201_response.g.dart';

/// BoardingRollCallControllerOpen201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class BoardingRollCallControllerOpen201Response
    implements
        Built<
          BoardingRollCallControllerOpen201Response,
          BoardingRollCallControllerOpen201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BoardingRollCallView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  BoardingRollCallControllerOpen201Response._();

  factory BoardingRollCallControllerOpen201Response([
    void updates(BoardingRollCallControllerOpen201ResponseBuilder b),
  ]) = _$BoardingRollCallControllerOpen201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingRollCallControllerOpen201ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingRollCallControllerOpen201Response> get serializer =>
      _$BoardingRollCallControllerOpen201ResponseSerializer();
}

class _$BoardingRollCallControllerOpen201ResponseSerializer
    implements PrimitiveSerializer<BoardingRollCallControllerOpen201Response> {
  @override
  final Iterable<Type> types = const [
    BoardingRollCallControllerOpen201Response,
    _$BoardingRollCallControllerOpen201Response,
  ];

  @override
  final String wireName = r'BoardingRollCallControllerOpen201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingRollCallControllerOpen201Response object, {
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
      specifiedType: const FullType(BoardingRollCallView),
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
    BoardingRollCallControllerOpen201Response object, {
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
    required BoardingRollCallControllerOpen201ResponseBuilder result,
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
                    specifiedType: const FullType(BoardingRollCallView),
                  )
                  as BoardingRollCallView;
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
  BoardingRollCallControllerOpen201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingRollCallControllerOpen201ResponseBuilder();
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
