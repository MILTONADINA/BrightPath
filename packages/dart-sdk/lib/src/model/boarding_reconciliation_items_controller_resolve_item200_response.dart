//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/boarding_reconciliation_resolution_fact_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_reconciliation_items_controller_resolve_item200_response.g.dart';

/// BoardingReconciliationItemsControllerResolveItem200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class BoardingReconciliationItemsControllerResolveItem200Response
    implements
        Built<
          BoardingReconciliationItemsControllerResolveItem200Response,
          BoardingReconciliationItemsControllerResolveItem200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BoardingReconciliationResolutionFactDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  BoardingReconciliationItemsControllerResolveItem200Response._();

  factory BoardingReconciliationItemsControllerResolveItem200Response([
    void updates(
      BoardingReconciliationItemsControllerResolveItem200ResponseBuilder b,
    ),
  ]) = _$BoardingReconciliationItemsControllerResolveItem200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    BoardingReconciliationItemsControllerResolveItem200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingReconciliationItemsControllerResolveItem200Response>
  get serializer =>
      _$BoardingReconciliationItemsControllerResolveItem200ResponseSerializer();
}

class _$BoardingReconciliationItemsControllerResolveItem200ResponseSerializer
    implements
        PrimitiveSerializer<
          BoardingReconciliationItemsControllerResolveItem200Response
        > {
  @override
  final Iterable<Type> types = const [
    BoardingReconciliationItemsControllerResolveItem200Response,
    _$BoardingReconciliationItemsControllerResolveItem200Response,
  ];

  @override
  final String wireName =
      r'BoardingReconciliationItemsControllerResolveItem200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingReconciliationItemsControllerResolveItem200Response object, {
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
      specifiedType: const FullType(BoardingReconciliationResolutionFactDto),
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
    BoardingReconciliationItemsControllerResolveItem200Response object, {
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
    required BoardingReconciliationItemsControllerResolveItem200ResponseBuilder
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
                      BoardingReconciliationResolutionFactDto,
                    ),
                  )
                  as BoardingReconciliationResolutionFactDto;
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
  BoardingReconciliationItemsControllerResolveItem200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        BoardingReconciliationItemsControllerResolveItem200ResponseBuilder();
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
