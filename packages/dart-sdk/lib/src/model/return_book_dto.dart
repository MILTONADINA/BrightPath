//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'return_book_dto.g.dart';

/// ReturnBookDto
///
/// Properties:
/// * [conditionDisputed] - The physical condition of the returned copy is disputed. Recorded as a separate return fact; never creates a fine or blocks the return.
@BuiltValue()
abstract class ReturnBookDto
    implements Built<ReturnBookDto, ReturnBookDtoBuilder> {
  /// The physical condition of the returned copy is disputed. Recorded as a separate return fact; never creates a fine or blocks the return.
  @BuiltValueField(wireName: r'conditionDisputed')
  bool? get conditionDisputed;

  ReturnBookDto._();

  factory ReturnBookDto([void updates(ReturnBookDtoBuilder b)]) =
      _$ReturnBookDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReturnBookDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReturnBookDto> get serializer =>
      _$ReturnBookDtoSerializer();
}

class _$ReturnBookDtoSerializer implements PrimitiveSerializer<ReturnBookDto> {
  @override
  final Iterable<Type> types = const [ReturnBookDto, _$ReturnBookDto];

  @override
  final String wireName = r'ReturnBookDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReturnBookDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.conditionDisputed != null) {
      yield r'conditionDisputed';
      yield serializers.serialize(
        object.conditionDisputed,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ReturnBookDto object, {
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
    required ReturnBookDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'conditionDisputed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.conditionDisputed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReturnBookDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReturnBookDtoBuilder();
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
