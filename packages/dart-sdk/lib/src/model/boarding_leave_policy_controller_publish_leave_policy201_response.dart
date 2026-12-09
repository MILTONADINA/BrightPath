//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/boarding_leave_policy_version_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_leave_policy_controller_publish_leave_policy201_response.g.dart';

/// BoardingLeavePolicyControllerPublishLeavePolicy201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class BoardingLeavePolicyControllerPublishLeavePolicy201Response
    implements
        Built<
          BoardingLeavePolicyControllerPublishLeavePolicy201Response,
          BoardingLeavePolicyControllerPublishLeavePolicy201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BoardingLeavePolicyVersionView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  BoardingLeavePolicyControllerPublishLeavePolicy201Response._();

  factory BoardingLeavePolicyControllerPublishLeavePolicy201Response([
    void updates(
      BoardingLeavePolicyControllerPublishLeavePolicy201ResponseBuilder b,
    ),
  ]) = _$BoardingLeavePolicyControllerPublishLeavePolicy201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    BoardingLeavePolicyControllerPublishLeavePolicy201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingLeavePolicyControllerPublishLeavePolicy201Response>
  get serializer =>
      _$BoardingLeavePolicyControllerPublishLeavePolicy201ResponseSerializer();
}

class _$BoardingLeavePolicyControllerPublishLeavePolicy201ResponseSerializer
    implements
        PrimitiveSerializer<
          BoardingLeavePolicyControllerPublishLeavePolicy201Response
        > {
  @override
  final Iterable<Type> types = const [
    BoardingLeavePolicyControllerPublishLeavePolicy201Response,
    _$BoardingLeavePolicyControllerPublishLeavePolicy201Response,
  ];

  @override
  final String wireName =
      r'BoardingLeavePolicyControllerPublishLeavePolicy201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingLeavePolicyControllerPublishLeavePolicy201Response object, {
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
      specifiedType: const FullType(BoardingLeavePolicyVersionView),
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
    BoardingLeavePolicyControllerPublishLeavePolicy201Response object, {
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
    required BoardingLeavePolicyControllerPublishLeavePolicy201ResponseBuilder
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
                    specifiedType: const FullType(
                      BoardingLeavePolicyVersionView,
                    ),
                  )
                  as BoardingLeavePolicyVersionView;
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
  BoardingLeavePolicyControllerPublishLeavePolicy201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        BoardingLeavePolicyControllerPublishLeavePolicy201ResponseBuilder();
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
