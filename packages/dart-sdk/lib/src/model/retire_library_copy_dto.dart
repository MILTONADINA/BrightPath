//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'retire_library_copy_dto.g.dart';

/// RetireLibraryCopyDto
///
/// Properties:
/// * [intentId] - Client intent ID (FR-003); a retry reuses this value
/// * [expectedVersion] - Custody version the caller last read
@BuiltValue()
abstract class RetireLibraryCopyDto
    implements Built<RetireLibraryCopyDto, RetireLibraryCopyDtoBuilder> {
  /// Client intent ID (FR-003); a retry reuses this value
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Custody version the caller last read
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  RetireLibraryCopyDto._();

  factory RetireLibraryCopyDto([void updates(RetireLibraryCopyDtoBuilder b)]) =
      _$RetireLibraryCopyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RetireLibraryCopyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RetireLibraryCopyDto> get serializer =>
      _$RetireLibraryCopyDtoSerializer();
}

class _$RetireLibraryCopyDtoSerializer
    implements PrimitiveSerializer<RetireLibraryCopyDto> {
  @override
  final Iterable<Type> types = const [
    RetireLibraryCopyDto,
    _$RetireLibraryCopyDto,
  ];

  @override
  final String wireName = r'RetireLibraryCopyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RetireLibraryCopyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RetireLibraryCopyDto object, {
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
    required RetireLibraryCopyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RetireLibraryCopyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RetireLibraryCopyDtoBuilder();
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
