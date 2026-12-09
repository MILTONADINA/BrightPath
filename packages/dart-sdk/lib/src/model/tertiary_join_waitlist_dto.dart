//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_join_waitlist_dto.g.dart';

/// TertiaryJoinWaitlistDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [caseId] - A WAITLISTED admission case
@BuiltValue()
abstract class TertiaryJoinWaitlistDto
    implements Built<TertiaryJoinWaitlistDto, TertiaryJoinWaitlistDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// A WAITLISTED admission case
  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  TertiaryJoinWaitlistDto._();

  factory TertiaryJoinWaitlistDto([
    void updates(TertiaryJoinWaitlistDtoBuilder b),
  ]) = _$TertiaryJoinWaitlistDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryJoinWaitlistDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryJoinWaitlistDto> get serializer =>
      _$TertiaryJoinWaitlistDtoSerializer();
}

class _$TertiaryJoinWaitlistDtoSerializer
    implements PrimitiveSerializer<TertiaryJoinWaitlistDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryJoinWaitlistDto,
    _$TertiaryJoinWaitlistDto,
  ];

  @override
  final String wireName = r'TertiaryJoinWaitlistDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryJoinWaitlistDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryJoinWaitlistDto object, {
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
    required TertiaryJoinWaitlistDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryJoinWaitlistDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryJoinWaitlistDtoBuilder();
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
