//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/work_order_type_page.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_governed_controller_list_types200_response.g.dart';

/// SecurityGovernedControllerListTypes200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class SecurityGovernedControllerListTypes200Response
    implements
        Built<SecurityGovernedControllerListTypes200Response,
            SecurityGovernedControllerListTypes200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  WorkOrderTypePage get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  SecurityGovernedControllerListTypes200Response._();

  factory SecurityGovernedControllerListTypes200Response(
          [void updates(
              SecurityGovernedControllerListTypes200ResponseBuilder b)]) =
      _$SecurityGovernedControllerListTypes200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          SecurityGovernedControllerListTypes200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityGovernedControllerListTypes200Response>
      get serializer =>
          _$SecurityGovernedControllerListTypes200ResponseSerializer();
}

class _$SecurityGovernedControllerListTypes200ResponseSerializer
    implements
        PrimitiveSerializer<SecurityGovernedControllerListTypes200Response> {
  @override
  final Iterable<Type> types = const [
    SecurityGovernedControllerListTypes200Response,
    _$SecurityGovernedControllerListTypes200Response
  ];

  @override
  final String wireName = r'SecurityGovernedControllerListTypes200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityGovernedControllerListTypes200Response object, {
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
      specifiedType: const FullType(WorkOrderTypePage),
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
    SecurityGovernedControllerListTypes200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required SecurityGovernedControllerListTypes200ResponseBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(WorkOrderTypePage),
          ) as WorkOrderTypePage;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BrightPathResponseMeta),
          ) as BrightPathResponseMeta;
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
  SecurityGovernedControllerListTypes200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityGovernedControllerListTypes200ResponseBuilder();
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
