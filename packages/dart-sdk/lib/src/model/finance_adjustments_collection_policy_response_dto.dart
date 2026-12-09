//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_collection_policy_response_dto.g.dart';

/// FinanceAdjustmentsCollectionPolicyResponseDto
///
/// Properties:
/// * [id]
/// * [actionKind]
/// * [version]
/// * [state] - No activation operation exists; drafts never act
/// * [replayed]
@BuiltValue()
abstract class FinanceAdjustmentsCollectionPolicyResponseDto
    implements
        Built<
          FinanceAdjustmentsCollectionPolicyResponseDto,
          FinanceAdjustmentsCollectionPolicyResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'action_kind')
  String get actionKind;

  @BuiltValueField(wireName: r'version')
  num get version;

  /// No activation operation exists; drafts never act
  @BuiltValueField(wireName: r'state')
  FinanceAdjustmentsCollectionPolicyResponseDtoStateEnum get state;
  // enum stateEnum {  draft,  };

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  FinanceAdjustmentsCollectionPolicyResponseDto._();

  factory FinanceAdjustmentsCollectionPolicyResponseDto([
    void updates(FinanceAdjustmentsCollectionPolicyResponseDtoBuilder b),
  ]) = _$FinanceAdjustmentsCollectionPolicyResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    FinanceAdjustmentsCollectionPolicyResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsCollectionPolicyResponseDto>
  get serializer => _$FinanceAdjustmentsCollectionPolicyResponseDtoSerializer();
}

class _$FinanceAdjustmentsCollectionPolicyResponseDtoSerializer
    implements
        PrimitiveSerializer<FinanceAdjustmentsCollectionPolicyResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsCollectionPolicyResponseDto,
    _$FinanceAdjustmentsCollectionPolicyResponseDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsCollectionPolicyResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsCollectionPolicyResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'action_kind';
    yield serializers.serialize(
      object.actionKind,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        FinanceAdjustmentsCollectionPolicyResponseDtoStateEnum,
      ),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsCollectionPolicyResponseDto object, {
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
    required FinanceAdjustmentsCollectionPolicyResponseDtoBuilder result,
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
        case r'action_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actionKind = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsCollectionPolicyResponseDtoStateEnum,
                    ),
                  )
                  as FinanceAdjustmentsCollectionPolicyResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsCollectionPolicyResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsCollectionPolicyResponseDtoBuilder();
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

class FinanceAdjustmentsCollectionPolicyResponseDtoStateEnum extends EnumClass {
  /// No activation operation exists; drafts never act
  @BuiltValueEnumConst(wireName: r'draft')
  static const FinanceAdjustmentsCollectionPolicyResponseDtoStateEnum draft =
      _$financeAdjustmentsCollectionPolicyResponseDtoStateEnum_draft;

  static Serializer<FinanceAdjustmentsCollectionPolicyResponseDtoStateEnum>
  get serializer =>
      _$financeAdjustmentsCollectionPolicyResponseDtoStateEnumSerializer;

  const FinanceAdjustmentsCollectionPolicyResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsCollectionPolicyResponseDtoStateEnum>
  get values => _$financeAdjustmentsCollectionPolicyResponseDtoStateEnumValues;
  static FinanceAdjustmentsCollectionPolicyResponseDtoStateEnum valueOf(
    String name,
  ) => _$financeAdjustmentsCollectionPolicyResponseDtoStateEnumValueOf(name);
}
