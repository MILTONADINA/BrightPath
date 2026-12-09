//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_visitor_entry_view.g.dart';

/// SecurityVisitorEntryView
///
/// Properties:
/// * [id]
/// * [visitorName]
/// * [purpose]
/// * [hostName]
/// * [idDocumentNumber] - Present only when the entry procedure required it
/// * [phone] - Present only when the entry procedure required it
/// * [email] - Present only when the entry procedure required it
/// * [retentionClass]
/// * [procedureVersion]
/// * [staffPerformedProcedure]
/// * [cleared] - Always false: no clearance
/// * [enteredAt]
/// * [exitedAt]
/// * [expiredAt]
/// * [state]
/// * [corrections]
@BuiltValue()
abstract class SecurityVisitorEntryView
    implements
        Built<SecurityVisitorEntryView, SecurityVisitorEntryViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'visitor_name')
  String get visitorName;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'host_name')
  String? get hostName;

  /// Present only when the entry procedure required it
  @BuiltValueField(wireName: r'id_document_number')
  String? get idDocumentNumber;

  /// Present only when the entry procedure required it
  @BuiltValueField(wireName: r'phone')
  String? get phone;

  /// Present only when the entry procedure required it
  @BuiltValueField(wireName: r'email')
  String? get email;

  @BuiltValueField(wireName: r'retention_class')
  String get retentionClass;

  @BuiltValueField(wireName: r'procedure_version')
  int get procedureVersion;

  @BuiltValueField(wireName: r'staff_performed_procedure')
  bool get staffPerformedProcedure;

  /// Always false: no clearance
  @BuiltValueField(wireName: r'cleared')
  bool get cleared;

  @BuiltValueField(wireName: r'entered_at')
  DateTime get enteredAt;

  @BuiltValueField(wireName: r'exited_at')
  DateTime? get exitedAt;

  @BuiltValueField(wireName: r'expired_at')
  DateTime? get expiredAt;

  @BuiltValueField(wireName: r'state')
  SecurityVisitorEntryViewStateEnum get state;
  // enum stateEnum {  on_site,  departed,  expired_not_confirmed_departed,  };

  @BuiltValueField(wireName: r'corrections')
  int get corrections;

  SecurityVisitorEntryView._();

  factory SecurityVisitorEntryView([
    void updates(SecurityVisitorEntryViewBuilder b),
  ]) = _$SecurityVisitorEntryView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityVisitorEntryViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityVisitorEntryView> get serializer =>
      _$SecurityVisitorEntryViewSerializer();
}

class _$SecurityVisitorEntryViewSerializer
    implements PrimitiveSerializer<SecurityVisitorEntryView> {
  @override
  final Iterable<Type> types = const [
    SecurityVisitorEntryView,
    _$SecurityVisitorEntryView,
  ];

  @override
  final String wireName = r'SecurityVisitorEntryView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityVisitorEntryView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'visitor_name';
    yield serializers.serialize(
      object.visitorName,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'host_name';
    yield object.hostName == null
        ? null
        : serializers.serialize(
            object.hostName,
            specifiedType: const FullType.nullable(String),
          );
    if (object.idDocumentNumber != null) {
      yield r'id_document_number';
      yield serializers.serialize(
        object.idDocumentNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.phone != null) {
      yield r'phone';
      yield serializers.serialize(
        object.phone,
        specifiedType: const FullType(String),
      );
    }
    if (object.email != null) {
      yield r'email';
      yield serializers.serialize(
        object.email,
        specifiedType: const FullType(String),
      );
    }
    yield r'retention_class';
    yield serializers.serialize(
      object.retentionClass,
      specifiedType: const FullType(String),
    );
    yield r'procedure_version';
    yield serializers.serialize(
      object.procedureVersion,
      specifiedType: const FullType(int),
    );
    yield r'staff_performed_procedure';
    yield serializers.serialize(
      object.staffPerformedProcedure,
      specifiedType: const FullType(bool),
    );
    yield r'cleared';
    yield serializers.serialize(
      object.cleared,
      specifiedType: const FullType(bool),
    );
    yield r'entered_at';
    yield serializers.serialize(
      object.enteredAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'exited_at';
    yield object.exitedAt == null
        ? null
        : serializers.serialize(
            object.exitedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'expired_at';
    yield object.expiredAt == null
        ? null
        : serializers.serialize(
            object.expiredAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(SecurityVisitorEntryViewStateEnum),
    );
    yield r'corrections';
    yield serializers.serialize(
      object.corrections,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityVisitorEntryView object, {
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
    required SecurityVisitorEntryViewBuilder result,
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
        case r'visitor_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.visitorName = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'host_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.hostName = valueDes;
          break;
        case r'id_document_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.idDocumentNumber = valueDes;
          break;
        case r'phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phone = valueDes;
          break;
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.email = valueDes;
          break;
        case r'retention_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.retentionClass = valueDes;
          break;
        case r'procedure_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.procedureVersion = valueDes;
          break;
        case r'staff_performed_procedure':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.staffPerformedProcedure = valueDes;
          break;
        case r'cleared':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.cleared = valueDes;
          break;
        case r'entered_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.enteredAt = valueDes;
          break;
        case r'exited_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.exitedAt = valueDes;
          break;
        case r'expired_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.expiredAt = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityVisitorEntryViewStateEnum,
                    ),
                  )
                  as SecurityVisitorEntryViewStateEnum;
          result.state = valueDes;
          break;
        case r'corrections':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.corrections = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityVisitorEntryView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityVisitorEntryViewBuilder();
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

class SecurityVisitorEntryViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'on_site')
  static const SecurityVisitorEntryViewStateEnum onSite =
      _$securityVisitorEntryViewStateEnum_onSite;
  @BuiltValueEnumConst(wireName: r'departed')
  static const SecurityVisitorEntryViewStateEnum departed =
      _$securityVisitorEntryViewStateEnum_departed;
  @BuiltValueEnumConst(wireName: r'expired_not_confirmed_departed')
  static const SecurityVisitorEntryViewStateEnum expiredNotConfirmedDeparted =
      _$securityVisitorEntryViewStateEnum_expiredNotConfirmedDeparted;

  static Serializer<SecurityVisitorEntryViewStateEnum> get serializer =>
      _$securityVisitorEntryViewStateEnumSerializer;

  const SecurityVisitorEntryViewStateEnum._(String name) : super(name);

  static BuiltSet<SecurityVisitorEntryViewStateEnum> get values =>
      _$securityVisitorEntryViewStateEnumValues;
  static SecurityVisitorEntryViewStateEnum valueOf(String name) =>
      _$securityVisitorEntryViewStateEnumValueOf(name);
}
