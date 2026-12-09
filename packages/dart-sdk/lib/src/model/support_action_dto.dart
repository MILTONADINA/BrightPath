//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'support_action_dto.g.dart';

/// SupportActionDto
///
/// Properties:
/// * [id]
/// * [recipientPrincipalId]
/// * [state]
@BuiltValue()
abstract class SupportActionDto
    implements Built<SupportActionDto, SupportActionDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'recipient_principal_id')
  String get recipientPrincipalId;

  @BuiltValueField(wireName: r'state')
  String get state;

  SupportActionDto._();

  factory SupportActionDto([void updates(SupportActionDtoBuilder b)]) =
      _$SupportActionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SupportActionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SupportActionDto> get serializer =>
      _$SupportActionDtoSerializer();
}

class _$SupportActionDtoSerializer
    implements PrimitiveSerializer<SupportActionDto> {
  @override
  final Iterable<Type> types = const [SupportActionDto, _$SupportActionDto];

  @override
  final String wireName = r'SupportActionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SupportActionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'recipient_principal_id';
    yield serializers.serialize(
      object.recipientPrincipalId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SupportActionDto object, {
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
    required SupportActionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'recipient_principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientPrincipalId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SupportActionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SupportActionDtoBuilder();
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
