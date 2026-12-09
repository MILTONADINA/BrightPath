//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_registration_load_consequence_dto.g.dart';

/// TertiaryRegistrationLoadConsequenceDto
///
/// Properties:
/// * [kind] - Declared load kind named by the school policy
/// * [limit]
/// * [before]
/// * [after]
/// * [decided] - False when a course involved declares no unit for this load kind
@BuiltValue()
abstract class TertiaryRegistrationLoadConsequenceDto
    implements
        Built<
          TertiaryRegistrationLoadConsequenceDto,
          TertiaryRegistrationLoadConsequenceDtoBuilder
        > {
  /// Declared load kind named by the school policy
  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'limit')
  num? get limit;

  @BuiltValueField(wireName: r'before')
  num get before;

  @BuiltValueField(wireName: r'after')
  num get after;

  /// False when a course involved declares no unit for this load kind
  @BuiltValueField(wireName: r'decided')
  bool get decided;

  TertiaryRegistrationLoadConsequenceDto._();

  factory TertiaryRegistrationLoadConsequenceDto([
    void updates(TertiaryRegistrationLoadConsequenceDtoBuilder b),
  ]) = _$TertiaryRegistrationLoadConsequenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRegistrationLoadConsequenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRegistrationLoadConsequenceDto> get serializer =>
      _$TertiaryRegistrationLoadConsequenceDtoSerializer();
}

class _$TertiaryRegistrationLoadConsequenceDtoSerializer
    implements PrimitiveSerializer<TertiaryRegistrationLoadConsequenceDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRegistrationLoadConsequenceDto,
    _$TertiaryRegistrationLoadConsequenceDto,
  ];

  @override
  final String wireName = r'TertiaryRegistrationLoadConsequenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRegistrationLoadConsequenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'limit';
    yield object.limit == null
        ? null
        : serializers.serialize(
            object.limit,
            specifiedType: const FullType.nullable(num),
          );
    yield r'before';
    yield serializers.serialize(
      object.before,
      specifiedType: const FullType(num),
    );
    yield r'after';
    yield serializers.serialize(
      object.after,
      specifiedType: const FullType(num),
    );
    yield r'decided';
    yield serializers.serialize(
      object.decided,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRegistrationLoadConsequenceDto object, {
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
    required TertiaryRegistrationLoadConsequenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.limit = valueDes;
          break;
        case r'before':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.before = valueDes;
          break;
        case r'after':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.after = valueDes;
          break;
        case r'decided':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.decided = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRegistrationLoadConsequenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRegistrationLoadConsequenceDtoBuilder();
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
