//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_integration_status_dto.g.dart';

/// ApiDtoErrorsIntegrationStatusDto
///
/// Properties:
/// * [name]
/// * [configured]
/// * [sandbox]
@BuiltValue()
abstract class ApiDtoErrorsIntegrationStatusDto
    implements
        Built<
          ApiDtoErrorsIntegrationStatusDto,
          ApiDtoErrorsIntegrationStatusDtoBuilder
        > {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'configured')
  bool get configured;

  @BuiltValueField(wireName: r'sandbox')
  bool get sandbox;

  ApiDtoErrorsIntegrationStatusDto._();

  factory ApiDtoErrorsIntegrationStatusDto([
    void updates(ApiDtoErrorsIntegrationStatusDtoBuilder b),
  ]) = _$ApiDtoErrorsIntegrationStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsIntegrationStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsIntegrationStatusDto> get serializer =>
      _$ApiDtoErrorsIntegrationStatusDtoSerializer();
}

class _$ApiDtoErrorsIntegrationStatusDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsIntegrationStatusDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsIntegrationStatusDto,
    _$ApiDtoErrorsIntegrationStatusDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsIntegrationStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsIntegrationStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'configured';
    yield serializers.serialize(
      object.configured,
      specifiedType: const FullType(bool),
    );
    yield r'sandbox';
    yield serializers.serialize(
      object.sandbox,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsIntegrationStatusDto object, {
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
    required ApiDtoErrorsIntegrationStatusDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'configured':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.configured = valueDes;
          break;
        case r'sandbox':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.sandbox = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsIntegrationStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsIntegrationStatusDtoBuilder();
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
