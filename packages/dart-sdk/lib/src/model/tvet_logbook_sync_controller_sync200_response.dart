//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tvet_placement_log_sync_result_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_logbook_sync_controller_sync200_response.g.dart';

/// TvetLogbookSyncControllerSync200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TvetLogbookSyncControllerSync200Response
    implements
        Built<
          TvetLogbookSyncControllerSync200Response,
          TvetLogbookSyncControllerSync200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TvetPlacementLogSyncResultDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TvetLogbookSyncControllerSync200Response._();

  factory TvetLogbookSyncControllerSync200Response([
    void updates(TvetLogbookSyncControllerSync200ResponseBuilder b),
  ]) = _$TvetLogbookSyncControllerSync200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetLogbookSyncControllerSync200ResponseBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetLogbookSyncControllerSync200Response> get serializer =>
      _$TvetLogbookSyncControllerSync200ResponseSerializer();
}

class _$TvetLogbookSyncControllerSync200ResponseSerializer
    implements PrimitiveSerializer<TvetLogbookSyncControllerSync200Response> {
  @override
  final Iterable<Type> types = const [
    TvetLogbookSyncControllerSync200Response,
    _$TvetLogbookSyncControllerSync200Response,
  ];

  @override
  final String wireName = r'TvetLogbookSyncControllerSync200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetLogbookSyncControllerSync200Response object, {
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
      specifiedType: const FullType(TvetPlacementLogSyncResultDto),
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
    TvetLogbookSyncControllerSync200Response object, {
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
    required TvetLogbookSyncControllerSync200ResponseBuilder result,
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
                      TvetPlacementLogSyncResultDto,
                    ),
                  )
                  as TvetPlacementLogSyncResultDto;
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
  TvetLogbookSyncControllerSync200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetLogbookSyncControllerSync200ResponseBuilder();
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
