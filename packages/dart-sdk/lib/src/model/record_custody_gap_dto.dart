//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_custody_gap_dto.g.dart';

/// RecordCustodyGapDto
///
/// Properties:
/// * [handoverKind]
/// * [gapFromActor]
/// * [gapToActor]
/// * [gapReason]
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class RecordCustodyGapDto
    implements Built<RecordCustodyGapDto, RecordCustodyGapDtoBuilder> {
  @BuiltValueField(wireName: r'handover_kind')
  RecordCustodyGapDtoHandoverKindEnum get handoverKind;
  // enum handoverKindEnum {  paper,  digital,  };

  @BuiltValueField(wireName: r'gap_from_actor')
  String get gapFromActor;

  @BuiltValueField(wireName: r'gap_to_actor')
  String get gapToActor;

  @BuiltValueField(wireName: r'gap_reason')
  String get gapReason;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordCustodyGapDto._();

  factory RecordCustodyGapDto([void updates(RecordCustodyGapDtoBuilder b)]) =
      _$RecordCustodyGapDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordCustodyGapDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordCustodyGapDto> get serializer =>
      _$RecordCustodyGapDtoSerializer();
}

class _$RecordCustodyGapDtoSerializer
    implements PrimitiveSerializer<RecordCustodyGapDto> {
  @override
  final Iterable<Type> types = const [
    RecordCustodyGapDto,
    _$RecordCustodyGapDto,
  ];

  @override
  final String wireName = r'RecordCustodyGapDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordCustodyGapDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'handover_kind';
    yield serializers.serialize(
      object.handoverKind,
      specifiedType: const FullType(RecordCustodyGapDtoHandoverKindEnum),
    );
    yield r'gap_from_actor';
    yield serializers.serialize(
      object.gapFromActor,
      specifiedType: const FullType(String),
    );
    yield r'gap_to_actor';
    yield serializers.serialize(
      object.gapToActor,
      specifiedType: const FullType(String),
    );
    yield r'gap_reason';
    yield serializers.serialize(
      object.gapReason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordCustodyGapDto object, {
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
    required RecordCustodyGapDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'handover_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordCustodyGapDtoHandoverKindEnum,
                    ),
                  )
                  as RecordCustodyGapDtoHandoverKindEnum;
          result.handoverKind = valueDes;
          break;
        case r'gap_from_actor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gapFromActor = valueDes;
          break;
        case r'gap_to_actor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gapToActor = valueDes;
          break;
        case r'gap_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gapReason = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordCustodyGapDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordCustodyGapDtoBuilder();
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

class RecordCustodyGapDtoHandoverKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'paper')
  static const RecordCustodyGapDtoHandoverKindEnum paper =
      _$recordCustodyGapDtoHandoverKindEnum_paper;
  @BuiltValueEnumConst(wireName: r'digital')
  static const RecordCustodyGapDtoHandoverKindEnum digital =
      _$recordCustodyGapDtoHandoverKindEnum_digital;

  static Serializer<RecordCustodyGapDtoHandoverKindEnum> get serializer =>
      _$recordCustodyGapDtoHandoverKindEnumSerializer;

  const RecordCustodyGapDtoHandoverKindEnum._(String name) : super(name);

  static BuiltSet<RecordCustodyGapDtoHandoverKindEnum> get values =>
      _$recordCustodyGapDtoHandoverKindEnumValues;
  static RecordCustodyGapDtoHandoverKindEnum valueOf(String name) =>
      _$recordCustodyGapDtoHandoverKindEnumValueOf(name);
}
