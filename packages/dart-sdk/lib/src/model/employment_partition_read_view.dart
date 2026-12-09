//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/employment_partition_row_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_partition_read_view.g.dart';

/// EmploymentPartitionReadView
///
/// Properties:
/// * [partition]
/// * [data]
@BuiltValue()
abstract class EmploymentPartitionReadView
    implements
        Built<EmploymentPartitionReadView, EmploymentPartitionReadViewBuilder> {
  @BuiltValueField(wireName: r'partition')
  EmploymentPartitionReadViewPartitionEnum get partition;
  // enum partitionEnum {  contact,  identity,  safeguarding,  qualifications,  health,  conduct,  performance,  compensation,  bank_tax,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<EmploymentPartitionRowView> get data;

  EmploymentPartitionReadView._();

  factory EmploymentPartitionReadView([
    void updates(EmploymentPartitionReadViewBuilder b),
  ]) = _$EmploymentPartitionReadView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentPartitionReadViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentPartitionReadView> get serializer =>
      _$EmploymentPartitionReadViewSerializer();
}

class _$EmploymentPartitionReadViewSerializer
    implements PrimitiveSerializer<EmploymentPartitionReadView> {
  @override
  final Iterable<Type> types = const [
    EmploymentPartitionReadView,
    _$EmploymentPartitionReadView,
  ];

  @override
  final String wireName = r'EmploymentPartitionReadView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentPartitionReadView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'partition';
    yield serializers.serialize(
      object.partition,
      specifiedType: const FullType(EmploymentPartitionReadViewPartitionEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(EmploymentPartitionRowView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentPartitionReadView object, {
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
    required EmploymentPartitionReadViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'partition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentPartitionReadViewPartitionEnum,
                    ),
                  )
                  as EmploymentPartitionReadViewPartitionEnum;
          result.partition = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(EmploymentPartitionRowView),
                    ]),
                  )
                  as BuiltList<EmploymentPartitionRowView>;
          result.data.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentPartitionReadView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentPartitionReadViewBuilder();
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

class EmploymentPartitionReadViewPartitionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'contact')
  static const EmploymentPartitionReadViewPartitionEnum contact =
      _$employmentPartitionReadViewPartitionEnum_contact;
  @BuiltValueEnumConst(wireName: r'identity')
  static const EmploymentPartitionReadViewPartitionEnum identity =
      _$employmentPartitionReadViewPartitionEnum_identity;
  @BuiltValueEnumConst(wireName: r'safeguarding')
  static const EmploymentPartitionReadViewPartitionEnum safeguarding =
      _$employmentPartitionReadViewPartitionEnum_safeguarding;
  @BuiltValueEnumConst(wireName: r'qualifications')
  static const EmploymentPartitionReadViewPartitionEnum qualifications =
      _$employmentPartitionReadViewPartitionEnum_qualifications;
  @BuiltValueEnumConst(wireName: r'health')
  static const EmploymentPartitionReadViewPartitionEnum health =
      _$employmentPartitionReadViewPartitionEnum_health;
  @BuiltValueEnumConst(wireName: r'conduct')
  static const EmploymentPartitionReadViewPartitionEnum conduct =
      _$employmentPartitionReadViewPartitionEnum_conduct;
  @BuiltValueEnumConst(wireName: r'performance')
  static const EmploymentPartitionReadViewPartitionEnum performance =
      _$employmentPartitionReadViewPartitionEnum_performance;
  @BuiltValueEnumConst(wireName: r'compensation')
  static const EmploymentPartitionReadViewPartitionEnum compensation =
      _$employmentPartitionReadViewPartitionEnum_compensation;
  @BuiltValueEnumConst(wireName: r'bank_tax')
  static const EmploymentPartitionReadViewPartitionEnum bankTax =
      _$employmentPartitionReadViewPartitionEnum_bankTax;

  static Serializer<EmploymentPartitionReadViewPartitionEnum> get serializer =>
      _$employmentPartitionReadViewPartitionEnumSerializer;

  const EmploymentPartitionReadViewPartitionEnum._(String name) : super(name);

  static BuiltSet<EmploymentPartitionReadViewPartitionEnum> get values =>
      _$employmentPartitionReadViewPartitionEnumValues;
  static EmploymentPartitionReadViewPartitionEnum valueOf(String name) =>
      _$employmentPartitionReadViewPartitionEnumValueOf(name);
}
