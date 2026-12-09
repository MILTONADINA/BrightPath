//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenant_isolation_page_cohort_dto.g.dart';

/// TenantIsolationPageCohortDto
///
/// Properties:
/// * [total]
/// * [asOf]
/// * [snapshotId]
@BuiltValue()
abstract class TenantIsolationPageCohortDto
    implements
        Built<
          TenantIsolationPageCohortDto,
          TenantIsolationPageCohortDtoBuilder
        > {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'as_of')
  String get asOf;

  @BuiltValueField(wireName: r'snapshot_id')
  String get snapshotId;

  TenantIsolationPageCohortDto._();

  factory TenantIsolationPageCohortDto([
    void updates(TenantIsolationPageCohortDtoBuilder b),
  ]) = _$TenantIsolationPageCohortDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenantIsolationPageCohortDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenantIsolationPageCohortDto> get serializer =>
      _$TenantIsolationPageCohortDtoSerializer();
}

class _$TenantIsolationPageCohortDtoSerializer
    implements PrimitiveSerializer<TenantIsolationPageCohortDto> {
  @override
  final Iterable<Type> types = const [
    TenantIsolationPageCohortDto,
    _$TenantIsolationPageCohortDto,
  ];

  @override
  final String wireName = r'TenantIsolationPageCohortDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenantIsolationPageCohortDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
    yield r'as_of';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(String),
    );
    yield r'snapshot_id';
    yield serializers.serialize(
      object.snapshotId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenantIsolationPageCohortDto object, {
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
    required TenantIsolationPageCohortDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.total = valueDes;
          break;
        case r'as_of':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.asOf = valueDes;
          break;
        case r'snapshot_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.snapshotId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenantIsolationPageCohortDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenantIsolationPageCohortDtoBuilder();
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
