//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admin_controller_cleanup_test_data200_response.g.dart';

/// AdminControllerCleanupTestData200Response
///
/// Properties:
/// * [success]
/// * [message]
@BuiltValue()
abstract class AdminControllerCleanupTestData200Response
    implements
        Built<
          AdminControllerCleanupTestData200Response,
          AdminControllerCleanupTestData200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'message')
  String get message;

  AdminControllerCleanupTestData200Response._();

  factory AdminControllerCleanupTestData200Response([
    void updates(AdminControllerCleanupTestData200ResponseBuilder b),
  ]) = _$AdminControllerCleanupTestData200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdminControllerCleanupTestData200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdminControllerCleanupTestData200Response> get serializer =>
      _$AdminControllerCleanupTestData200ResponseSerializer();
}

class _$AdminControllerCleanupTestData200ResponseSerializer
    implements PrimitiveSerializer<AdminControllerCleanupTestData200Response> {
  @override
  final Iterable<Type> types = const [
    AdminControllerCleanupTestData200Response,
    _$AdminControllerCleanupTestData200Response,
  ];

  @override
  final String wireName = r'AdminControllerCleanupTestData200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdminControllerCleanupTestData200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdminControllerCleanupTestData200Response object, {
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
    required AdminControllerCleanupTestData200ResponseBuilder result,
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
        case r'message':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.message = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdminControllerCleanupTestData200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdminControllerCleanupTestData200ResponseBuilder();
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
