//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_aid_record_response_dto.g.dart';

/// FinanceAdjustmentsAidRecordResponseDto
///
/// Properties:
/// * [id]
/// * [record] - Record kind
/// * [state]
/// * [replayed]
@BuiltValue()
abstract class FinanceAdjustmentsAidRecordResponseDto
    implements
        Built<
          FinanceAdjustmentsAidRecordResponseDto,
          FinanceAdjustmentsAidRecordResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Record kind
  @BuiltValueField(wireName: r'record')
  FinanceAdjustmentsAidRecordResponseDtoRecordEnum get record;
  // enum recordEnum {  policy,  application,  decision,  credit,  appeal,  sponsorship,  };

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  FinanceAdjustmentsAidRecordResponseDto._();

  factory FinanceAdjustmentsAidRecordResponseDto([
    void updates(FinanceAdjustmentsAidRecordResponseDtoBuilder b),
  ]) = _$FinanceAdjustmentsAidRecordResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsAidRecordResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsAidRecordResponseDto> get serializer =>
      _$FinanceAdjustmentsAidRecordResponseDtoSerializer();
}

class _$FinanceAdjustmentsAidRecordResponseDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsAidRecordResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsAidRecordResponseDto,
    _$FinanceAdjustmentsAidRecordResponseDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsAidRecordResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsAidRecordResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'record';
    yield serializers.serialize(
      object.record,
      specifiedType: const FullType(
        FinanceAdjustmentsAidRecordResponseDtoRecordEnum,
      ),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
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
    FinanceAdjustmentsAidRecordResponseDto object, {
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
    required FinanceAdjustmentsAidRecordResponseDtoBuilder result,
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
        case r'record':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsAidRecordResponseDtoRecordEnum,
                    ),
                  )
                  as FinanceAdjustmentsAidRecordResponseDtoRecordEnum;
          result.record = valueDes;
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
  FinanceAdjustmentsAidRecordResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsAidRecordResponseDtoBuilder();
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

class FinanceAdjustmentsAidRecordResponseDtoRecordEnum extends EnumClass {
  /// Record kind
  @BuiltValueEnumConst(wireName: r'policy')
  static const FinanceAdjustmentsAidRecordResponseDtoRecordEnum policy =
      _$financeAdjustmentsAidRecordResponseDtoRecordEnum_policy;

  /// Record kind
  @BuiltValueEnumConst(wireName: r'application')
  static const FinanceAdjustmentsAidRecordResponseDtoRecordEnum application =
      _$financeAdjustmentsAidRecordResponseDtoRecordEnum_application;

  /// Record kind
  @BuiltValueEnumConst(wireName: r'decision')
  static const FinanceAdjustmentsAidRecordResponseDtoRecordEnum decision =
      _$financeAdjustmentsAidRecordResponseDtoRecordEnum_decision;

  /// Record kind
  @BuiltValueEnumConst(wireName: r'credit')
  static const FinanceAdjustmentsAidRecordResponseDtoRecordEnum credit =
      _$financeAdjustmentsAidRecordResponseDtoRecordEnum_credit;

  /// Record kind
  @BuiltValueEnumConst(wireName: r'appeal')
  static const FinanceAdjustmentsAidRecordResponseDtoRecordEnum appeal =
      _$financeAdjustmentsAidRecordResponseDtoRecordEnum_appeal;

  /// Record kind
  @BuiltValueEnumConst(wireName: r'sponsorship')
  static const FinanceAdjustmentsAidRecordResponseDtoRecordEnum sponsorship =
      _$financeAdjustmentsAidRecordResponseDtoRecordEnum_sponsorship;

  static Serializer<FinanceAdjustmentsAidRecordResponseDtoRecordEnum>
  get serializer =>
      _$financeAdjustmentsAidRecordResponseDtoRecordEnumSerializer;

  const FinanceAdjustmentsAidRecordResponseDtoRecordEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsAidRecordResponseDtoRecordEnum>
  get values => _$financeAdjustmentsAidRecordResponseDtoRecordEnumValues;
  static FinanceAdjustmentsAidRecordResponseDtoRecordEnum valueOf(
    String name,
  ) => _$financeAdjustmentsAidRecordResponseDtoRecordEnumValueOf(name);
}
