//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'resolve_handover_dto.g.dart';

/// ResolveHandoverDto
///
/// Properties:
/// * [resolutionId] - Client id of the resolution event
/// * [reason]
/// * [verificationRef]
/// * [recipientRef]
@BuiltValue()
abstract class ResolveHandoverDto
    implements Built<ResolveHandoverDto, ResolveHandoverDtoBuilder> {
  /// Client id of the resolution event
  @BuiltValueField(wireName: r'resolution_id')
  String get resolutionId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'verification_ref')
  String get verificationRef;

  @BuiltValueField(wireName: r'recipient_ref')
  String? get recipientRef;

  ResolveHandoverDto._();

  factory ResolveHandoverDto([void updates(ResolveHandoverDtoBuilder b)]) =
      _$ResolveHandoverDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResolveHandoverDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResolveHandoverDto> get serializer =>
      _$ResolveHandoverDtoSerializer();
}

class _$ResolveHandoverDtoSerializer
    implements PrimitiveSerializer<ResolveHandoverDto> {
  @override
  final Iterable<Type> types = const [ResolveHandoverDto, _$ResolveHandoverDto];

  @override
  final String wireName = r'ResolveHandoverDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResolveHandoverDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'resolution_id';
    yield serializers.serialize(
      object.resolutionId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'verification_ref';
    yield serializers.serialize(
      object.verificationRef,
      specifiedType: const FullType(String),
    );
    if (object.recipientRef != null) {
      yield r'recipient_ref';
      yield serializers.serialize(
        object.recipientRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ResolveHandoverDto object, {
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
    required ResolveHandoverDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'resolution_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resolutionId = valueDes;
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
        case r'verification_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.verificationRef = valueDes;
          break;
        case r'recipient_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResolveHandoverDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResolveHandoverDtoBuilder();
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
