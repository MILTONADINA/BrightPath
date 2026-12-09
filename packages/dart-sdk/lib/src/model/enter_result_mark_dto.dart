//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enter_result_mark_dto.g.dart';

/// EnterResultMarkDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [registrationId] - Approved exam registration
/// * [mark] - Mark from 0 to 100 with at most two decimal places
/// * [rubricRef] - Rubric reference bound to this mark
/// * [examinedVersionRef] - Exact examined version reference
@BuiltValue()
abstract class EnterResultMarkDto
    implements Built<EnterResultMarkDto, EnterResultMarkDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Approved exam registration
  @BuiltValueField(wireName: r'registration_id')
  String get registrationId;

  /// Mark from 0 to 100 with at most two decimal places
  @BuiltValueField(wireName: r'mark')
  String get mark;

  /// Rubric reference bound to this mark
  @BuiltValueField(wireName: r'rubric_ref')
  String get rubricRef;

  /// Exact examined version reference
  @BuiltValueField(wireName: r'examined_version_ref')
  String get examinedVersionRef;

  EnterResultMarkDto._();

  factory EnterResultMarkDto([void updates(EnterResultMarkDtoBuilder b)]) =
      _$EnterResultMarkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnterResultMarkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnterResultMarkDto> get serializer =>
      _$EnterResultMarkDtoSerializer();
}

class _$EnterResultMarkDtoSerializer
    implements PrimitiveSerializer<EnterResultMarkDto> {
  @override
  final Iterable<Type> types = const [EnterResultMarkDto, _$EnterResultMarkDto];

  @override
  final String wireName = r'EnterResultMarkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnterResultMarkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'registration_id';
    yield serializers.serialize(
      object.registrationId,
      specifiedType: const FullType(String),
    );
    yield r'mark';
    yield serializers.serialize(
      object.mark,
      specifiedType: const FullType(String),
    );
    yield r'rubric_ref';
    yield serializers.serialize(
      object.rubricRef,
      specifiedType: const FullType(String),
    );
    yield r'examined_version_ref';
    yield serializers.serialize(
      object.examinedVersionRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnterResultMarkDto object, {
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
    required EnterResultMarkDtoBuilder result,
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
        case r'registration_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.registrationId = valueDes;
          break;
        case r'mark':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.mark = valueDes;
          break;
        case r'rubric_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.rubricRef = valueDes;
          break;
        case r'examined_version_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examinedVersionRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnterResultMarkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnterResultMarkDtoBuilder();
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
