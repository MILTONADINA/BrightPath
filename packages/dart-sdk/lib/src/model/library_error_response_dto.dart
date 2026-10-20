//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_validation_error_dto.dart';
import 'package:brightpath_api/src/model/library_error_response_dto_message.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_error_response_dto.g.dart';

/// LibraryErrorResponseDto
///
/// Properties:
/// * [statusCode]
/// * [message]
/// * [error]
/// * [code] - Stable refusal code, e.g. LIBRARY.RESERVATION.STALE
/// * [errors] - Per-field failures; present on 400 \"Validation failed\" (app-setup.ts ValidationPipe).
@BuiltValue()
abstract class LibraryErrorResponseDto
    implements Built<LibraryErrorResponseDto, LibraryErrorResponseDtoBuilder> {
  @BuiltValueField(wireName: r'statusCode')
  num get statusCode;

  @BuiltValueField(wireName: r'message')
  LibraryErrorResponseDtoMessage get message;

  @BuiltValueField(wireName: r'error')
  String? get error;

  /// Stable refusal code, e.g. LIBRARY.RESERVATION.STALE
  @BuiltValueField(wireName: r'code')
  String? get code;

  /// Per-field failures; present on 400 \"Validation failed\" (app-setup.ts ValidationPipe).
  @BuiltValueField(wireName: r'errors')
  BuiltList<LibraryValidationErrorDto>? get errors;

  LibraryErrorResponseDto._();

  factory LibraryErrorResponseDto([
    void updates(LibraryErrorResponseDtoBuilder b),
  ]) = _$LibraryErrorResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryErrorResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryErrorResponseDto> get serializer =>
      _$LibraryErrorResponseDtoSerializer();
}

class _$LibraryErrorResponseDtoSerializer
    implements PrimitiveSerializer<LibraryErrorResponseDto> {
  @override
  final Iterable<Type> types = const [
    LibraryErrorResponseDto,
    _$LibraryErrorResponseDto,
  ];

  @override
  final String wireName = r'LibraryErrorResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryErrorResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'statusCode';
    yield serializers.serialize(
      object.statusCode,
      specifiedType: const FullType(num),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(LibraryErrorResponseDtoMessage),
    );
    if (object.error != null) {
      yield r'error';
      yield serializers.serialize(
        object.error,
        specifiedType: const FullType(String),
      );
    }
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
        specifiedType: const FullType(String),
      );
    }
    if (object.errors != null) {
      yield r'errors';
      yield serializers.serialize(
        object.errors,
        specifiedType: const FullType(BuiltList, [
          FullType(LibraryValidationErrorDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryErrorResponseDto object, {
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
    required LibraryErrorResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'statusCode':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.statusCode = valueDes;
          break;
        case r'message':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LibraryErrorResponseDtoMessage),
          ) as LibraryErrorResponseDtoMessage;
          result.message.replace(valueDes);
          break;
        case r'error':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.error = valueDes;
          break;
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'errors':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(LibraryValidationErrorDto),
            ]),
          ) as BuiltList<LibraryValidationErrorDto>;
          result.errors.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryErrorResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryErrorResponseDtoBuilder();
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
