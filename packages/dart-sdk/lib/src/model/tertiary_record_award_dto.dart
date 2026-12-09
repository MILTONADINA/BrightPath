//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_record_award_dto.g.dart';

/// TertiaryRecordAwardDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [classificationId]
/// * [audience] - Audience the award belongs to (graduating group)
/// * [supersedesId] - The award this corrects (required once one exists)
@BuiltValue()
abstract class TertiaryRecordAwardDto
    implements Built<TertiaryRecordAwardDto, TertiaryRecordAwardDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'classification_id')
  String get classificationId;

  /// Audience the award belongs to (graduating group)
  @BuiltValueField(wireName: r'audience')
  String get audience;

  /// The award this corrects (required once one exists)
  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  TertiaryRecordAwardDto._();

  factory TertiaryRecordAwardDto([
    void updates(TertiaryRecordAwardDtoBuilder b),
  ]) = _$TertiaryRecordAwardDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRecordAwardDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRecordAwardDto> get serializer =>
      _$TertiaryRecordAwardDtoSerializer();
}

class _$TertiaryRecordAwardDtoSerializer
    implements PrimitiveSerializer<TertiaryRecordAwardDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRecordAwardDto,
    _$TertiaryRecordAwardDto,
  ];

  @override
  final String wireName = r'TertiaryRecordAwardDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRecordAwardDto object, {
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
    yield r'classification_id';
    yield serializers.serialize(
      object.classificationId,
      specifiedType: const FullType(String),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRecordAwardDto object, {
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
    required TertiaryRecordAwardDtoBuilder result,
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
        case r'classification_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classificationId = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audience = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRecordAwardDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRecordAwardDtoBuilder();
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
