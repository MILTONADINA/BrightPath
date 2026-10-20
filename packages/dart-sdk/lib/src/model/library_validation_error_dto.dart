//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_validation_error_dto.g.dart';

/// LibraryValidationErrorDto
///
/// Properties:
/// * [field]
/// * [constraints] - class-validator constraint name to message
@BuiltValue()
abstract class LibraryValidationErrorDto
    implements
        Built<LibraryValidationErrorDto, LibraryValidationErrorDtoBuilder> {
  @BuiltValueField(wireName: r'field')
  String get field;

  /// class-validator constraint name to message
  @BuiltValueField(wireName: r'constraints')
  BuiltMap<String, String>? get constraints;

  LibraryValidationErrorDto._();

  factory LibraryValidationErrorDto([
    void updates(LibraryValidationErrorDtoBuilder b),
  ]) = _$LibraryValidationErrorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryValidationErrorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryValidationErrorDto> get serializer =>
      _$LibraryValidationErrorDtoSerializer();
}

class _$LibraryValidationErrorDtoSerializer
    implements PrimitiveSerializer<LibraryValidationErrorDto> {
  @override
  final Iterable<Type> types = const [
    LibraryValidationErrorDto,
    _$LibraryValidationErrorDto,
  ];

  @override
  final String wireName = r'LibraryValidationErrorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryValidationErrorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'field';
    yield serializers.serialize(
      object.field,
      specifiedType: const FullType(String),
    );
    if (object.constraints != null) {
      yield r'constraints';
      yield serializers.serialize(
        object.constraints,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType(String),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryValidationErrorDto object, {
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
    required LibraryValidationErrorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'field':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.field = valueDes;
          break;
        case r'constraints':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltMap, [
              FullType(String),
              FullType(String),
            ]),
          ) as BuiltMap<String, String>;
          result.constraints.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryValidationErrorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryValidationErrorDtoBuilder();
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
