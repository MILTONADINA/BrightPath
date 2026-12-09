//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_review_dto.g.dart';

/// RecordReviewDto
///
/// Properties:
/// * [intentId] - Client-generated stable intent identifier for replay
/// * [organizationId] - School leaf organization id
/// * [state]
/// * [sourceVersions] - Evidence and policy versions the review read
/// * [conflictDeclaration] - True when the reviewer has a declared conflict (refused)
@BuiltValue()
abstract class RecordReviewDto
    implements Built<RecordReviewDto, RecordReviewDtoBuilder> {
  /// Client-generated stable intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School leaf organization id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'state')
  RecordReviewDtoStateEnum get state;
  // enum stateEnum {  IN_REVIEW,  READY_FOR_DECISION,  };

  /// Evidence and policy versions the review read
  @BuiltValueField(wireName: r'source_versions')
  BuiltMap<String, JsonObject?> get sourceVersions;

  /// True when the reviewer has a declared conflict (refused)
  @BuiltValueField(wireName: r'conflict_declaration')
  bool get conflictDeclaration;

  RecordReviewDto._();

  factory RecordReviewDto([void updates(RecordReviewDtoBuilder b)]) =
      _$RecordReviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordReviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordReviewDto> get serializer =>
      _$RecordReviewDtoSerializer();
}

class _$RecordReviewDtoSerializer
    implements PrimitiveSerializer<RecordReviewDto> {
  @override
  final Iterable<Type> types = const [RecordReviewDto, _$RecordReviewDto];

  @override
  final String wireName = r'RecordReviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordReviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(RecordReviewDtoStateEnum),
    );
    yield r'source_versions';
    yield serializers.serialize(
      object.sourceVersions,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'conflict_declaration';
    yield serializers.serialize(
      object.conflictDeclaration,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordReviewDto object, {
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
    required RecordReviewDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RecordReviewDtoStateEnum),
                  )
                  as RecordReviewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'source_versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.sourceVersions.replace(valueDes);
          break;
        case r'conflict_declaration':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.conflictDeclaration = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordReviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordReviewDtoBuilder();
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

class RecordReviewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'IN_REVIEW')
  static const RecordReviewDtoStateEnum IN_REVIEW =
      _$recordReviewDtoStateEnum_IN_REVIEW;
  @BuiltValueEnumConst(wireName: r'READY_FOR_DECISION')
  static const RecordReviewDtoStateEnum READY_FOR_DECISION =
      _$recordReviewDtoStateEnum_READY_FOR_DECISION;

  static Serializer<RecordReviewDtoStateEnum> get serializer =>
      _$recordReviewDtoStateEnumSerializer;

  const RecordReviewDtoStateEnum._(String name) : super(name);

  static BuiltSet<RecordReviewDtoStateEnum> get values =>
      _$recordReviewDtoStateEnumValues;
  static RecordReviewDtoStateEnum valueOf(String name) =>
      _$recordReviewDtoStateEnumValueOf(name);
}
