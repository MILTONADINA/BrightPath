//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/tenancy_lifecycle_suspension_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'entitlement_suspension_controller_suspend201_response.g.dart';

/// EntitlementSuspensionControllerSuspend201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class EntitlementSuspensionControllerSuspend201Response
    implements
        Built<
          EntitlementSuspensionControllerSuspend201Response,
          EntitlementSuspensionControllerSuspend201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TenancyLifecycleSuspensionResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  EntitlementSuspensionControllerSuspend201Response._();

  factory EntitlementSuspensionControllerSuspend201Response([
    void updates(EntitlementSuspensionControllerSuspend201ResponseBuilder b),
  ]) = _$EntitlementSuspensionControllerSuspend201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    EntitlementSuspensionControllerSuspend201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EntitlementSuspensionControllerSuspend201Response>
  get serializer =>
      _$EntitlementSuspensionControllerSuspend201ResponseSerializer();
}

class _$EntitlementSuspensionControllerSuspend201ResponseSerializer
    implements
        PrimitiveSerializer<EntitlementSuspensionControllerSuspend201Response> {
  @override
  final Iterable<Type> types = const [
    EntitlementSuspensionControllerSuspend201Response,
    _$EntitlementSuspensionControllerSuspend201Response,
  ];

  @override
  final String wireName = r'EntitlementSuspensionControllerSuspend201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EntitlementSuspensionControllerSuspend201Response object, {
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
      specifiedType: const FullType(TenancyLifecycleSuspensionResponseDto),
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
    EntitlementSuspensionControllerSuspend201Response object, {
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
    required EntitlementSuspensionControllerSuspend201ResponseBuilder result,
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
                      TenancyLifecycleSuspensionResponseDto,
                    ),
                  )
                  as TenancyLifecycleSuspensionResponseDto;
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
  EntitlementSuspensionControllerSuspend201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EntitlementSuspensionControllerSuspend201ResponseBuilder();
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
