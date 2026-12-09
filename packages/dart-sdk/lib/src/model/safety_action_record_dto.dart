//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'safety_action_record_dto.g.dart';

/// SafetyActionRecordDto
///
/// Properties:
/// * [id]
/// * [actionCode]
/// * [recipientPrincipalId]
/// * [state]
@BuiltValue()
abstract class SafetyActionRecordDto
    implements Built<SafetyActionRecordDto, SafetyActionRecordDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'action_code')
  String get actionCode;

  @BuiltValueField(wireName: r'recipient_principal_id')
  String get recipientPrincipalId;

  @BuiltValueField(wireName: r'state')
  String get state;

  SafetyActionRecordDto._();

  factory SafetyActionRecordDto([
    void updates(SafetyActionRecordDtoBuilder b),
  ]) = _$SafetyActionRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SafetyActionRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SafetyActionRecordDto> get serializer =>
      _$SafetyActionRecordDtoSerializer();
}

class _$SafetyActionRecordDtoSerializer
    implements PrimitiveSerializer<SafetyActionRecordDto> {
  @override
  final Iterable<Type> types = const [
    SafetyActionRecordDto,
    _$SafetyActionRecordDto,
  ];

  @override
  final String wireName = r'SafetyActionRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SafetyActionRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'action_code';
    yield serializers.serialize(
      object.actionCode,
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
    SafetyActionRecordDto object, {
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
    required SafetyActionRecordDtoBuilder result,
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
        case r'action_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actionCode = valueDes;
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
  SafetyActionRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SafetyActionRecordDtoBuilder();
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
