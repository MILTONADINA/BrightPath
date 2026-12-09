//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrolment_exit_closed_membership_view.g.dart';

/// EnrolmentExitClosedMembershipView
///
/// Properties:
/// * [membershipKind]
/// * [membershipId]
/// * [endedAt]
@BuiltValue()
abstract class EnrolmentExitClosedMembershipView
    implements
        Built<
          EnrolmentExitClosedMembershipView,
          EnrolmentExitClosedMembershipViewBuilder
        > {
  @BuiltValueField(wireName: r'membership_kind')
  EnrolmentExitClosedMembershipViewMembershipKindEnum get membershipKind;
  // enum membershipKindEnum {  enrolment,  bed,  transport,  };

  @BuiltValueField(wireName: r'membership_id')
  String get membershipId;

  @BuiltValueField(wireName: r'ended_at')
  DateTime get endedAt;

  EnrolmentExitClosedMembershipView._();

  factory EnrolmentExitClosedMembershipView([
    void updates(EnrolmentExitClosedMembershipViewBuilder b),
  ]) = _$EnrolmentExitClosedMembershipView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrolmentExitClosedMembershipViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrolmentExitClosedMembershipView> get serializer =>
      _$EnrolmentExitClosedMembershipViewSerializer();
}

class _$EnrolmentExitClosedMembershipViewSerializer
    implements PrimitiveSerializer<EnrolmentExitClosedMembershipView> {
  @override
  final Iterable<Type> types = const [
    EnrolmentExitClosedMembershipView,
    _$EnrolmentExitClosedMembershipView,
  ];

  @override
  final String wireName = r'EnrolmentExitClosedMembershipView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrolmentExitClosedMembershipView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'membership_kind';
    yield serializers.serialize(
      object.membershipKind,
      specifiedType: const FullType(
        EnrolmentExitClosedMembershipViewMembershipKindEnum,
      ),
    );
    yield r'membership_id';
    yield serializers.serialize(
      object.membershipId,
      specifiedType: const FullType(String),
    );
    yield r'ended_at';
    yield serializers.serialize(
      object.endedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrolmentExitClosedMembershipView object, {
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
    required EnrolmentExitClosedMembershipViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'membership_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EnrolmentExitClosedMembershipViewMembershipKindEnum,
                    ),
                  )
                  as EnrolmentExitClosedMembershipViewMembershipKindEnum;
          result.membershipKind = valueDes;
          break;
        case r'membership_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.membershipId = valueDes;
          break;
        case r'ended_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.endedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrolmentExitClosedMembershipView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrolmentExitClosedMembershipViewBuilder();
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

class EnrolmentExitClosedMembershipViewMembershipKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'enrolment')
  static const EnrolmentExitClosedMembershipViewMembershipKindEnum enrolment =
      _$enrolmentExitClosedMembershipViewMembershipKindEnum_enrolment;
  @BuiltValueEnumConst(wireName: r'bed')
  static const EnrolmentExitClosedMembershipViewMembershipKindEnum bed =
      _$enrolmentExitClosedMembershipViewMembershipKindEnum_bed;
  @BuiltValueEnumConst(wireName: r'transport')
  static const EnrolmentExitClosedMembershipViewMembershipKindEnum transport =
      _$enrolmentExitClosedMembershipViewMembershipKindEnum_transport;

  static Serializer<EnrolmentExitClosedMembershipViewMembershipKindEnum>
  get serializer =>
      _$enrolmentExitClosedMembershipViewMembershipKindEnumSerializer;

  const EnrolmentExitClosedMembershipViewMembershipKindEnum._(String name)
    : super(name);

  static BuiltSet<EnrolmentExitClosedMembershipViewMembershipKindEnum>
  get values => _$enrolmentExitClosedMembershipViewMembershipKindEnumValues;
  static EnrolmentExitClosedMembershipViewMembershipKindEnum valueOf(
    String name,
  ) => _$enrolmentExitClosedMembershipViewMembershipKindEnumValueOf(name);
}
