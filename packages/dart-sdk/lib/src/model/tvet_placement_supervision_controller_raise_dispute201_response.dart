//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/tvet_placement_log_dispute_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_supervision_controller_raise_dispute201_response.g.dart';

/// TvetPlacementSupervisionControllerRaiseDispute201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TvetPlacementSupervisionControllerRaiseDispute201Response
    implements
        Built<
          TvetPlacementSupervisionControllerRaiseDispute201Response,
          TvetPlacementSupervisionControllerRaiseDispute201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TvetPlacementLogDisputeResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TvetPlacementSupervisionControllerRaiseDispute201Response._();

  factory TvetPlacementSupervisionControllerRaiseDispute201Response([
    void updates(
      TvetPlacementSupervisionControllerRaiseDispute201ResponseBuilder b,
    ),
  ]) = _$TvetPlacementSupervisionControllerRaiseDispute201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TvetPlacementSupervisionControllerRaiseDispute201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementSupervisionControllerRaiseDispute201Response>
  get serializer =>
      _$TvetPlacementSupervisionControllerRaiseDispute201ResponseSerializer();
}

class _$TvetPlacementSupervisionControllerRaiseDispute201ResponseSerializer
    implements
        PrimitiveSerializer<
          TvetPlacementSupervisionControllerRaiseDispute201Response
        > {
  @override
  final Iterable<Type> types = const [
    TvetPlacementSupervisionControllerRaiseDispute201Response,
    _$TvetPlacementSupervisionControllerRaiseDispute201Response,
  ];

  @override
  final String wireName =
      r'TvetPlacementSupervisionControllerRaiseDispute201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementSupervisionControllerRaiseDispute201Response object, {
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
      specifiedType: const FullType(TvetPlacementLogDisputeResponseDto),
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
    TvetPlacementSupervisionControllerRaiseDispute201Response object, {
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
    required TvetPlacementSupervisionControllerRaiseDispute201ResponseBuilder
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
                      TvetPlacementLogDisputeResponseDto,
                    ),
                  )
                  as TvetPlacementLogDisputeResponseDto;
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
  TvetPlacementSupervisionControllerRaiseDispute201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TvetPlacementSupervisionControllerRaiseDispute201ResponseBuilder();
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
