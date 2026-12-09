//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_ops_visitor_exit_dto.g.dart';

/// SecurityOpsVisitorExitDto
///
/// Properties:
/// * [intentId]
@BuiltValue()
abstract class SecurityOpsVisitorExitDto
    implements
        Built<SecurityOpsVisitorExitDto, SecurityOpsVisitorExitDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  SecurityOpsVisitorExitDto._();

  factory SecurityOpsVisitorExitDto([
    void updates(SecurityOpsVisitorExitDtoBuilder b),
  ]) = _$SecurityOpsVisitorExitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityOpsVisitorExitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityOpsVisitorExitDto> get serializer =>
      _$SecurityOpsVisitorExitDtoSerializer();
}

class _$SecurityOpsVisitorExitDtoSerializer
    implements PrimitiveSerializer<SecurityOpsVisitorExitDto> {
  @override
  final Iterable<Type> types = const [
    SecurityOpsVisitorExitDto,
    _$SecurityOpsVisitorExitDto,
  ];

  @override
  final String wireName = r'SecurityOpsVisitorExitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityOpsVisitorExitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityOpsVisitorExitDto object, {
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
    required SecurityOpsVisitorExitDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityOpsVisitorExitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityOpsVisitorExitDtoBuilder();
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
