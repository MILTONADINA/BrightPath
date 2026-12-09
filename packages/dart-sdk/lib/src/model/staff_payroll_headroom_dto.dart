//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_headroom_dto.g.dart';

/// StaffPayrollHeadroomDto
///
/// Properties:
/// * [currency]
/// * [approvedNet] - Exact decimal string
/// * [committed] - Exact decimal string
/// * [remaining] - Exact decimal string
/// * [returnedReleased] - Exact decimal string
@BuiltValue()
abstract class StaffPayrollHeadroomDto
    implements Built<StaffPayrollHeadroomDto, StaffPayrollHeadroomDtoBuilder> {
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Exact decimal string
  @BuiltValueField(wireName: r'approvedNet')
  String get approvedNet;

  /// Exact decimal string
  @BuiltValueField(wireName: r'committed')
  String get committed;

  /// Exact decimal string
  @BuiltValueField(wireName: r'remaining')
  String get remaining;

  /// Exact decimal string
  @BuiltValueField(wireName: r'returnedReleased')
  String get returnedReleased;

  StaffPayrollHeadroomDto._();

  factory StaffPayrollHeadroomDto([
    void updates(StaffPayrollHeadroomDtoBuilder b),
  ]) = _$StaffPayrollHeadroomDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollHeadroomDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollHeadroomDto> get serializer =>
      _$StaffPayrollHeadroomDtoSerializer();
}

class _$StaffPayrollHeadroomDtoSerializer
    implements PrimitiveSerializer<StaffPayrollHeadroomDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollHeadroomDto,
    _$StaffPayrollHeadroomDto,
  ];

  @override
  final String wireName = r'StaffPayrollHeadroomDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollHeadroomDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'approvedNet';
    yield serializers.serialize(
      object.approvedNet,
      specifiedType: const FullType(String),
    );
    yield r'committed';
    yield serializers.serialize(
      object.committed,
      specifiedType: const FullType(String),
    );
    yield r'remaining';
    yield serializers.serialize(
      object.remaining,
      specifiedType: const FullType(String),
    );
    yield r'returnedReleased';
    yield serializers.serialize(
      object.returnedReleased,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollHeadroomDto object, {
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
    required StaffPayrollHeadroomDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'approvedNet':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvedNet = valueDes;
          break;
        case r'committed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.committed = valueDes;
          break;
        case r'remaining':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.remaining = valueDes;
          break;
        case r'returnedReleased':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.returnedReleased = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollHeadroomDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollHeadroomDtoBuilder();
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
