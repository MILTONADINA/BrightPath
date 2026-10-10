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
/// * [intentId] - Client-minted idempotency intent; a retry returns the first effect
/// * [expectedVersion] - The copy custody version this retirement saw
/// * [reason]
@BuiltValue()
abstract class RetireLibraryCopyDto
    implements Built<RetireLibraryCopyDto, RetireLibraryCopyDtoBuilder> {
  /// Client-minted idempotency intent; a retry returns the first effect
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The copy custody version this retirement saw
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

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
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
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
