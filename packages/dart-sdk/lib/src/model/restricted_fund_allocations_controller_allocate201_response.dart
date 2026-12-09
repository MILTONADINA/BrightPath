//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/restricted_fund_allocation_view.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'restricted_fund_allocations_controller_allocate201_response.g.dart';

/// RestrictedFundAllocationsControllerAllocate201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class RestrictedFundAllocationsControllerAllocate201Response
    implements
        Built<
          RestrictedFundAllocationsControllerAllocate201Response,
          RestrictedFundAllocationsControllerAllocate201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  RestrictedFundAllocationView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  RestrictedFundAllocationsControllerAllocate201Response._();

  factory RestrictedFundAllocationsControllerAllocate201Response([
    void updates(
      RestrictedFundAllocationsControllerAllocate201ResponseBuilder b,
    ),
  ]) = _$RestrictedFundAllocationsControllerAllocate201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    RestrictedFundAllocationsControllerAllocate201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RestrictedFundAllocationsControllerAllocate201Response>
  get serializer =>
      _$RestrictedFundAllocationsControllerAllocate201ResponseSerializer();
}

class _$RestrictedFundAllocationsControllerAllocate201ResponseSerializer
    implements
        PrimitiveSerializer<
          RestrictedFundAllocationsControllerAllocate201Response
        > {
  @override
  final Iterable<Type> types = const [
    RestrictedFundAllocationsControllerAllocate201Response,
    _$RestrictedFundAllocationsControllerAllocate201Response,
  ];

  @override
  final String wireName =
      r'RestrictedFundAllocationsControllerAllocate201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RestrictedFundAllocationsControllerAllocate201Response object, {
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
      specifiedType: const FullType(RestrictedFundAllocationView),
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
    RestrictedFundAllocationsControllerAllocate201Response object, {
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
    required RestrictedFundAllocationsControllerAllocate201ResponseBuilder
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
                    specifiedType: const FullType(RestrictedFundAllocationView),
                  )
                  as RestrictedFundAllocationView;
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
  RestrictedFundAllocationsControllerAllocate201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        RestrictedFundAllocationsControllerAllocate201ResponseBuilder();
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
