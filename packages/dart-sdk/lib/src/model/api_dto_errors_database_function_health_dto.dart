//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_database_function_health_dto.g.dart';

/// ApiDtoErrorsDatabaseFunctionHealthDto
///
/// Properties:
/// * [name]
/// * [exists]
/// * [executable]
/// * [lastChecked]
@BuiltValue()
abstract class ApiDtoErrorsDatabaseFunctionHealthDto
    implements
        Built<
          ApiDtoErrorsDatabaseFunctionHealthDto,
          ApiDtoErrorsDatabaseFunctionHealthDtoBuilder
        > {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'exists')
  bool get exists;

  @BuiltValueField(wireName: r'executable')
  bool get executable;

  @BuiltValueField(wireName: r'lastChecked')
  DateTime get lastChecked;

  ApiDtoErrorsDatabaseFunctionHealthDto._();

  factory ApiDtoErrorsDatabaseFunctionHealthDto([
    void updates(ApiDtoErrorsDatabaseFunctionHealthDtoBuilder b),
  ]) = _$ApiDtoErrorsDatabaseFunctionHealthDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsDatabaseFunctionHealthDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsDatabaseFunctionHealthDto> get serializer =>
      _$ApiDtoErrorsDatabaseFunctionHealthDtoSerializer();
}

class _$ApiDtoErrorsDatabaseFunctionHealthDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsDatabaseFunctionHealthDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsDatabaseFunctionHealthDto,
    _$ApiDtoErrorsDatabaseFunctionHealthDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsDatabaseFunctionHealthDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsDatabaseFunctionHealthDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'exists';
    yield serializers.serialize(
      object.exists,
      specifiedType: const FullType(bool),
    );
    yield r'executable';
    yield serializers.serialize(
      object.executable,
      specifiedType: const FullType(bool),
    );
    yield r'lastChecked';
    yield serializers.serialize(
      object.lastChecked,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsDatabaseFunctionHealthDto object, {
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
    required ApiDtoErrorsDatabaseFunctionHealthDtoBuilder result,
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
        case r'exists':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.exists = valueDes;
          break;
        case r'executable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.executable = valueDes;
          break;
        case r'lastChecked':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.lastChecked = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsDatabaseFunctionHealthDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsDatabaseFunctionHealthDtoBuilder();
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
