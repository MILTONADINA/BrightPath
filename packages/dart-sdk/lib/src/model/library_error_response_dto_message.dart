//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';

import 'dart:core';

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';
import 'package:one_of/one_of.dart';

part 'library_error_response_dto_message.g.dart';

/// LibraryErrorResponseDtoMessage
@BuiltValue()
abstract class LibraryErrorResponseDtoMessage
    implements
        Built<
          LibraryErrorResponseDtoMessage,
          LibraryErrorResponseDtoMessageBuilder
        > {
  /// One Of [BuiltList<String>], [String]
  OneOf get oneOf;

  LibraryErrorResponseDtoMessage._();

  factory LibraryErrorResponseDtoMessage([
    void updates(LibraryErrorResponseDtoMessageBuilder b),
  ]) = _$LibraryErrorResponseDtoMessage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryErrorResponseDtoMessageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryErrorResponseDtoMessage> get serializer =>
      _$LibraryErrorResponseDtoMessageSerializer();
}

class _$LibraryErrorResponseDtoMessageSerializer
    implements PrimitiveSerializer<LibraryErrorResponseDtoMessage> {
  @override
  final Iterable<Type> types = const [
    LibraryErrorResponseDtoMessage,
    _$LibraryErrorResponseDtoMessage,
  ];

  @override
  final String wireName = r'LibraryErrorResponseDtoMessage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryErrorResponseDtoMessage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {}

  @override
  Object serialize(
    Serializers serializers,
    LibraryErrorResponseDtoMessage object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final oneOf = object.oneOf;
    return serializers.serialize(
      oneOf.value,
      specifiedType: FullType(oneOf.valueType),
    )!;
  }

  @override
  LibraryErrorResponseDtoMessage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryErrorResponseDtoMessageBuilder();
    Object? oneOfDataSrc;
    final targetType = const FullType(OneOf, [
      FullType(String),
      FullType(BuiltList, [FullType(String)]),
    ]);
    oneOfDataSrc = serialized;
    result.oneOf = serializers.deserialize(
      oneOfDataSrc,
      specifiedType: targetType,
    ) as OneOf;
    return result.build();
  }
}
