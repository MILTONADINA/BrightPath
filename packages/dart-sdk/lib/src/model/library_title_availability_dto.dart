//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_title_availability_dto.g.dart';

/// LibraryTitleAvailabilityDto
///
/// Properties:
/// * [available] - Copies currently on the shelf
/// * [reserved]
/// * [onLoan]
/// * [lost]
/// * [retired]
/// * [circulating] - available + reserved + on_loan
@BuiltValue()
abstract class LibraryTitleAvailabilityDto
    implements
        Built<LibraryTitleAvailabilityDto, LibraryTitleAvailabilityDtoBuilder> {
  /// Copies currently on the shelf
  @BuiltValueField(wireName: r'available')
  num get available;

  @BuiltValueField(wireName: r'reserved')
  num get reserved;

  @BuiltValueField(wireName: r'on_loan')
  num get onLoan;

  @BuiltValueField(wireName: r'lost')
  num get lost;

  @BuiltValueField(wireName: r'retired')
  num get retired;

  /// available + reserved + on_loan
  @BuiltValueField(wireName: r'circulating')
  num get circulating;

  LibraryTitleAvailabilityDto._();

  factory LibraryTitleAvailabilityDto([
    void updates(LibraryTitleAvailabilityDtoBuilder b),
  ]) = _$LibraryTitleAvailabilityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryTitleAvailabilityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryTitleAvailabilityDto> get serializer =>
      _$LibraryTitleAvailabilityDtoSerializer();
}

class _$LibraryTitleAvailabilityDtoSerializer
    implements PrimitiveSerializer<LibraryTitleAvailabilityDto> {
  @override
  final Iterable<Type> types = const [
    LibraryTitleAvailabilityDto,
    _$LibraryTitleAvailabilityDto,
  ];

  @override
  final String wireName = r'LibraryTitleAvailabilityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryTitleAvailabilityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'available';
    yield serializers.serialize(
      object.available,
      specifiedType: const FullType(num),
    );
    yield r'reserved';
    yield serializers.serialize(
      object.reserved,
      specifiedType: const FullType(num),
    );
    yield r'on_loan';
    yield serializers.serialize(
      object.onLoan,
      specifiedType: const FullType(num),
    );
    yield r'lost';
    yield serializers.serialize(
      object.lost,
      specifiedType: const FullType(num),
    );
    yield r'retired';
    yield serializers.serialize(
      object.retired,
      specifiedType: const FullType(num),
    );
    yield r'circulating';
    yield serializers.serialize(
      object.circulating,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryTitleAvailabilityDto object, {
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
    required LibraryTitleAvailabilityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'available':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.available = valueDes;
          break;
        case r'reserved':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.reserved = valueDes;
          break;
        case r'on_loan':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.onLoan = valueDes;
          break;
        case r'lost':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.lost = valueDes;
          break;
        case r'retired':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.retired = valueDes;
          break;
        case r'circulating':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.circulating = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryTitleAvailabilityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryTitleAvailabilityDtoBuilder();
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
